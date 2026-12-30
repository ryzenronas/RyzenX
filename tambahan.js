// Popup tamu, batasan tamu, suka & penonton status, notifikasi pesanan admin.
// Muat SETELAH musik.js, SEBELUM member.js/admin.js
const VAPID_PUBLIK = "BB2jxfTXKIJxxNSXeoLobwoLkMO57FhJQcC1nA5gvTkhQomGHuLTYdM4_3zaczw9VzJ3XKxKk1Fp5vHa02HY7tk";

document.head.insertAdjacentHTML("beforeend", `<style>
.popup-guest{position:fixed;inset:0;z-index:40;background:#000b;display:grid;place-items:center;padding:20px}
.popup-guest[hidden]{display:none}
.popup-guest-card{width:100%;max-width:340px;background:#1b1d25;border:1px solid #fff3;border-radius:22px;padding:22px;text-align:center}
.popup-guest-card button{width:100%;margin:6px 0}
.bot-avatar{width:60px;height:60px;margin:0 auto;border-radius:50%;display:grid;place-items:center;background:#25d366;color:#000;font-size:28px;font-weight:700}
.lh-aksi button{width:auto;margin:6px 4px 0}
#penonton{position:fixed;left:0;right:0;bottom:0;max-height:60vh;overflow:auto;z-index:30;background:#1b1d25;color:#fff;border-radius:22px 22px 0 0;padding:18px}
#kabar{display:block;margin:10px 14px;padding:14px;border-radius:16px;background:#25d366;color:#000;font-weight:700;text-align:center}
#kabar[hidden],#aktif-notif[hidden]{display:none}
#aktif-notif{display:block;margin:10px 14px}
.produk-aksi{display:flex;gap:8px;flex-wrap:wrap}
</style>`);

/* ---------- TAMU: hanya status dan berita ---------- */
const BOLEH_TAMU = "[data-g], #lihat, #berita, #segar, #popup-guest, #intro, #buka, #tirai, #logout, .brand, a[href='#home']";
document.addEventListener("click", (e) => {
  if (!isGuest() || e.target.closest(BOLEH_TAMU)) return;
  if (!e.target.closest("a, button, input, textarea, select, label, [role=button]")) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  popupGuest("menggunakan fitur ini");
}, true);

/* ---------- SUKA & PENONTON STATUS ---------- */
const lihatStatusAsli = lihatStatus;
lihatStatus = (daftar, nama, user, admin) => {
  lihatStatusAsli(daftar, nama, user, admin);
  const layar = $("#lihat");
  const bawah = layar.querySelector(".lh-bawah");
  bawah.insertAdjacentHTML("beforeend", `<div class="lh-aksi"></div>`);
  const aksi = bawah.querySelector(".lh-aksi");

  const gambar = async () => {
    const n = [...layar.querySelectorAll(".lh-bar b")].filter((b) => b.style.width === "100%").length;
    const c = daftar[n];
    aksi.innerHTML = "";
    if (!c || !user || isGuest()) return;
    const id = String(c.id);
    const { data, error } = await db.from("story_likes").select("user_id").eq("story_id", id);
    if (error || !layar.isConnected || aksi.dataset.id === undefined) return;
    if (aksi.dataset.id !== id) return;
    let suka = data.some((x) => x.user_id === user.id), jumlah = data.length;
    const milik = c.user_id === user.id;
    aksi.innerHTML = `<button type="button" class="garis" data-suka></button>${milik || admin ? `<button type="button" class="garis" data-siapa>👁 Lihat penonton</button>` : ""}`;
    const tombol = aksi.querySelector("[data-suka]");
    const tulis = () => (tombol.textContent = `${suka ? "❤️" : "🤍"} ${jumlah}`);
    tulis();
    tombol.onclick = async () => {
      tombol.disabled = true;
      await ambil(suka
        ? db.from("story_likes").delete().eq("story_id", id).eq("user_id", user.id)
        : db.from("story_likes").insert({ story_id: id, user_id: user.id }));
      suka = !suka;
      jumlah += suka ? 1 : -1;
      tulis();
      tombol.disabled = false;
    };
    const siapa = aksi.querySelector("[data-siapa]");
    if (siapa) siapa.onclick = async () => {
      const orang = await ambil(db.rpc("penonton_status", { p_id: id }));
      $("#penonton")?.remove();
      layar.insertAdjacentHTML("beforeend", `<div id="penonton"><b>Dilihat ${orang.length} orang</b>
        ${orang.map((o) => `<p>${esc(o.username)} ${o.suka ? "❤️" : ""}</p>`).join("") || "<p>Belum ada.</p>"}
        <button type="button" class="garis">Tutup</button></div>`);
      $("#penonton button").onclick = () => $("#penonton").remove();
    };
  };
  const ganti = () => {
    const n = [...layar.querySelectorAll(".lh-bar b")].filter((b) => b.style.width === "100%").length;
    aksi.dataset.id = String(daftar[n]?.id);
    gambar();
  };
  new MutationObserver(ganti).observe(layar.querySelector("#lh-media"), { childList: true });
  ganti();
};

/* ---------- NOTIFIKASI PESANAN (ADMIN) ---------- */
const kunciKeBytes = (s) =>
  Uint8Array.from(atob((s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function daftarPush() {
  const reg = await navigator.serviceWorker.register("sw.js");
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunciKeBytes(VAPID_PUBLIK) }));
  await ambil(db.from("push_sub").upsert({ endpoint: sub.endpoint, data: sub.toJSON() }));
}

function notifAdmin() {
  $("header").insertAdjacentHTML("afterend", `<a id="kabar" href="#pesanan" hidden></a><button type="button" id="aktif-notif" hidden>🔔 Aktifkan notifikasi HP</button>`);

  const cek = async () => {
    const { count, error } = await db.from("orders").select("*", { count: "exact", head: true }).eq("status", "menunggu");
    if (error) return;
    $("#kabar").hidden = !count;
    $("#kabar").textContent = `🛒 ${count} pesanan menunggu. Ketuk untuk lihat.`;
  };
  cek();
  addEventListener("hashchange", cek);
  document.addEventListener("visibilitychange", () => !document.hidden && cek());
  setInterval(cek, 30000);
  db.channel("kabar-pesanan")
    .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, (p) => {
      cek();
      if (p.eventType === "INSERT") toast("Ada pesanan baru!");
    })
    .subscribe();

  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return;
  const tombol = $("#aktif-notif");
  if (Notification.permission === "granted") daftarPush().catch(console.error);
  else tombol.hidden = false;
  tombol.onclick = async () => {
    if ((await Notification.requestPermission()) !== "granted")
      return toast("Izin notifikasi ditolak. Aktifkan di pengaturan situs.");
    try {
      await daftarPush();
      tombol.hidden = true;
      toast("Notifikasi aktif");
    } catch (e) {
      toast("Gagal: " + e.message);
    }
  };
}

const jalankanSebelumTambahan = jalankan;
jalankan = (halaman) => {
  // dipasang lebih dulu dari router, jadi alamat sudah dikoreksi sebelum halaman digambar
  const jaga = () => {
    if (!isGuest() || ["", "#home"].includes(location.hash)) return;
    history.replaceState(null, "", "#home");
    popupGuest("membuka halaman tersebut");
  };
  addEventListener("hashchange", jaga);
  jaga();
  const hasil = jalankanSebelumTambahan(halaman);
  if (halaman.pengaturan) notifAdmin();
  return hasil;
};
