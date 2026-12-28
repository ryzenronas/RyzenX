// Ikon SVG, menu radial, robot, sosmed, dan status 24 jam
const P = {
  home: "M3 11 12 3l9 8M5 10v10h14V10", produk: "M12 3 21 8v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8", testimoni: "m12 3 3 6 6 1-4.5 4 1 6-5.500-3-5.5 3 1-6L3 10l6-1z",
  info: "M12 8h0M12 11v6M12 3a9 9 0 100 18 9 9 0 000-18z", generator: "M13 3 4 14h7l-1 7 9-11h-7z", downloader: "M12 3v12m-5-5 5 5 5-5M4 21h16",
  backsound: "M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zm11-2a3 3 0 11-6 0 3 3 0 016 0z", upload: "M12 16V4m-5 5 5-5 5 5M4 17v3h16v-3", tampilan: "M12 3v18M3 12h18", akun: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  pesanan: "M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 12h6", member: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-6 12-6 12 0M16 5a3 3 0 010 6M17 15c3 0 4 2 4 5",
  pengaturan: "M3 6h18v12H3zM3 10h18", keranjang: "M3 4h2l2 11h11l2-8H6M9 20h0M17 20h0", bantuan: "M4 13v-1a8 8 0 0116 0v1M4 13h3v6H4zm13 0h3v6h-3z",
  logout: "M10 4H4v16h6M15 8l4 4-4 4M19 12H9", menu: "M4 7h16M4 12h16M4 17h10", plus: "M12 5v14M5 12h14",
};
const ikon = (n) => `<svg class="ik" viewBox="0 0 24 24"><path d="${P[n]}"/></svg>`;
function hiasMenu() {
  document.querySelectorAll("aside nav a, .bawah a, #lembar a").forEach((a) => {
    const n = a.getAttribute("href").slice(1) || "logout";
    const i = a.querySelector("i");
    if (i && P[n]) i.innerHTML = ikon(n);
  });
  $("#buka").innerHTML = ikon("menu");
  $("#plus").innerHTML = ikon("plus");
  const item = [...document.querySelectorAll("#lembar a")];
  $("#lembar small")?.remove();
  item.forEach((a, i) => {
    const sudut = Math.PI * (1 - i / (item.length - 1));
    a.style.setProperty("--x", `${Math.cos(sudut) * 130}px`);
    a.style.setProperty("--y", `${-Math.sin(sudut) * 130}px`);
    a.style.setProperty("--d", `${i * 70}ms`);
  });
}
if (typeof pasangMenu === "function") {
  const menuLama = pasangMenu;
  pasangMenu = (admin) => {
    if ($(".bawah")) return;
    menuLama(admin);
    hiasMenu();
  };
}

const JENIS = ["WhatsApp", "YouTube", "Instagram", "Telegram", "TikTok"];
const UMUR = (24 * 3600 + 59 * 60 + 59) * 1000;
const sisa = (w) => {
  const d = Math.max(0, Math.floor((new Date(w).getTime() + UMUR - Date.now()) / 1000));
  return [d / 3600, (d / 60) % 60, d % 60].map((x) => String(Math.floor(x)).padStart(2, "0")).join(":");
};
async function muatSosial(admin) {
  if (!$("#cerita")) return;
  const [s, m, { data: { user } }] = await Promise.all([
    db.from("stories").select("*").gt("created_at", new Date(Date.now() - UMUR).toISOString()).order("created_at", { ascending: false }),
    db.from("sosmed").select("*").order("id"),
    db.auth.getUser(),
  ]);
  if (!$("#cerita")) return;
  $("#cerita").innerHTML = (s.data || []).map((c) => `<article class="kartu cerita"><b>${esc(c.username)}</b><p class="kecil">${tgl(c.created_at)} · hilang <span data-w="${c.created_at}">${sisa(c.created_at)}</span></p>
    ${c.media ? (c.video ? `<video src="${aman(c.media)}" controls playsinline></video>` : `<img src="${aman(c.media)}" alt="">`) : ""}<p>${esc(c.deskripsi)}</p>
    ${admin || c.user_id === user?.id ? `<button class="bahaya" data-hs="${c.id}">Hapus</button>` : ""}</article>`).join("") || `<p class="kecil">Belum ada status.</p>`;
  $("#sosmed").innerHTML = (m.data || []).map((x) => `<div class="kartu baris"><a class="tombol" target="_blank" rel="noopener" href="${aman(x.url)}">${esc(x.jenis)}</a>
    ${admin ? `<label class="cek"><input type="checkbox" data-pub="${x.id}" ${x.publik ? "checked" : ""}> Member bisa lihat</label><button class="bahaya" data-hm="${x.id}">Hapus</button>` : ""}</div>`).join("");
  const aksi = async (q) => { await ambil(q); muatSosial(admin); };
  document.querySelectorAll("[data-hs]").forEach((b) => (b.onclick = () => aksi(db.from("stories").delete().eq("id", b.dataset.hs))));
  document.querySelectorAll("[data-hm]").forEach((b) => (b.onclick = () => aksi(db.from("sosmed").delete().eq("id", b.dataset.hm))));
  document.querySelectorAll("[data-pub]").forEach((b) => (b.onchange = () => aksi(db.from("sosmed").update({ publik: b.checked }).eq("id", b.dataset.pub))));
}
if (typeof beranda === "function") {
  const berandaLama = beranda;
  let saluran;
  beranda = async (asli, admin) => {
    const h = await berandaLama(asli, admin);
    const tambah = admin ? `<form id="fm" class="kartu"><h2>Tambah sosial media</h2><select name="jenis">${JENIS.map((j) => `<option>${j}</option>`).join("")}</select><label>Link<input name="url" type="url" required></label><label class="cek"><input name="publik" type="checkbox" checked> Member bisa lihat</label><button>Tambah</button></form>` : "";
    const sosial = `<h2>Status</h2><form id="fs" class="kartu"><label>Deskripsi<input name="deskripsi" maxlength="300" required></label><label>Foto / video (opsional)<input name="file" type="file" accept="image/*,video/*"></label><button>Bagikan status</button></form><div id="cerita" class="geser"></div><h2>Sosial Media</h2><div id="sosmed"></div>${tambah}`;
    return {
      html: h.html.replace("<h2>Berita", sosial + "<h2>Berita"),
      pasang() {
        h.pasang?.();
        muatSosial(admin);
        saluran ||= db.channel("sosial").on("postgres_changes", { event: "*", schema: "public", table: "stories" }, () => muatSosial(admin)).on("postgres_changes", { event: "*", schema: "public", table: "sosmed" }, () => muatSosial(admin)).subscribe();
        $("#fs").onsubmit = async (e) => {
          e.preventDefault();
          if (!cekAkses("membagikan status")) return;
          const f = e.target.elements, file = f.file.files[0], tombol = e.target.querySelector("button");
          tombol.disabled = true;
          try {
            const media = file ? await unggah("qr", file) : null;
            await ambil(db.from("stories").insert({ deskripsi: f.deskripsi.value, media, video: !!file?.type.startsWith("video") }));
            e.target.reset();
            muatSosial(admin);
          } catch (err) {}
          tombol.disabled = false;
        };
        if (admin) $("#fm").onsubmit = async (e) => {
          e.preventDefault();
          const f = e.target.elements;
          await ambil(db.from("sosmed").insert({ jenis: f.jenis.value, url: f.url.value, publik: f.publik.checked }));
          e.target.reset();
          muatSosial(admin);
        };
      },
    };
  };
}
setInterval(() => document.querySelectorAll("[data-w]").forEach((e) => (e.textContent = sisa(e.dataset.w))), 1000);

// Robot dengan gelembung bicara mengetik
const ROBOT = `<svg class="robot" viewBox="0 0 200 190"><g class="antena"><rect x="30" y="45" width="10" height="35" rx="5"/><rect x="160" y="45" width="10" height="35" rx="5"/></g><g class="lambai"><ellipse cx="172" cy="122" rx="12" ry="24" transform="rotate(35 172 122)"/></g><ellipse cx="38" cy="140" rx="12" ry="22" transform="rotate(35 38 140)"/><path d="M58 122h84c0 36-18 60-42 60s-42-24-42-60z"/><path class="biru" d="M76 138h48q-4 24-24 24t-24-24z"/><rect x="36" y="28" width="128" height="98" rx="48"/><rect class="layar" x="52" y="50" width="96" height="58" rx="28"/><g class="mata"><path d="M70 83q10-14 20 0M110 83q10-14 20 0"/></g></svg>`;
let ketik;
function robotBilang(teks, gaya = "") {
  const g = $("#gelembung"), r = $(".robot");
  r.setAttribute("class", `robot ${gaya}`);
  clearInterval(ketik);
  g.innerHTML = `<span class="titik"><i></i><i></i><i></i></span>`;
  let n = 0;
  setTimeout(() => {
    clearInterval(ketik);
    ketik = setInterval(() => {
      g.textContent = teks.slice(0, ++n);
      if (n >= teks.length) clearInterval(ketik);
    }, 30);
  }, 600);
}
if ($(".auth")) {
  $(".auth").insertAdjacentHTML("afterbegin", `<div id="gelembung"></div>${ROBOT}`);
  const masuk = !!$("#form-login"), lupa = !!$("#form-lupa");
  const aturan = "Minimal 8 karakter ya, terus harus ada huruf besar, huruf kecil, simbol, sama nomor";
  robotBilang(lupa ? "Lupa sandi ya? Isi username sama email kamu." : masuk ? "Wellcome to website Nizar Store, silahkan login/register dulu ya" : "Silahkan register yaaa orang baik");
  const sandi = [...document.querySelectorAll(".auth input[type=password]")];
  document.querySelectorAll(".auth input").forEach((i) => {
    i.addEventListener("focus", () => {
      const rahasia = i.type === "password";
      const t = lupa ? "" : masuk ? (rahasia ? "Masukin password yang valid ya biar bisa masuk" : "Masukkan username yang sudah terdaftar")
        : rahasia ? (i === sandi[0] ? aturan : "Samain ya passwordnya, terus jangan sampe lupa otheyyyy")
        : i.type === "email" ? "Masukin email yang valid yah, soalnya nanti aku bakal ngirim link verifikasi ke emailmu"
        : "Masukin terserah ya, jangan pake spasi atau huruf besar";
      if (t) robotBilang(t, t.includes("otheyyyy") ? "senang" : "");
      if (rahasia) setTimeout(() => $(".robot").classList.add("merem"), 0);
    });
    i.addEventListener("blur", () => $(".robot").classList.remove("merem"));
  });
  // Aturan hanya untuk sandi baru, login akun lama tidak diubah
  const baru = $("#form-baru") ? [$("#form-baru input")] : masuk || lupa ? [] : sandi.slice(0, 1);
  baru.forEach((i) => {
    i.minLength = 8;
    i.pattern = "(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}";
    i.title = aturan;
  });
  const u = !masuk && !lupa && $(".auth input[name=username]");
  if (u) { u.pattern = "[^A-Z ]+"; u.title = "Jangan pakai spasi atau huruf besar"; }
  $("#form-login")?.insertAdjacentHTML("afterend", `<p><a href="lupa.html">Lupa kata sandi?</a></p>`);
}

async function botGagal(username, err) {
  if (/confirm/i.test(err.message)) return robotBilang("Cek email kamu dulu ya, klik link verifikasinya.");
  const { data, error } = await db.rpc("username_dipakai", { p_username: username.trim() });
  if (!error) robotBilang(data ? "Salah nih passwordnya, yuk ubah dulu" : "Waduh, belum kedaftar nih, yuk register dulu", "sedih");
}
