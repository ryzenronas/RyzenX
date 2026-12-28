// Status ala WhatsApp + perbaikan video profil. Muat SETELAH pintar.js
document.head.insertAdjacentHTML("beforeend", `<style>
.profil-video>video,.bingkai>video{display:block;width:100%;max-height:230px;aspect-ratio:16/9;object-fit:cover;border-radius:18px;background:#000}
.bingkai{position:relative;margin-bottom:14px}
.suara{position:absolute;right:10px;bottom:10px;margin:0;padding:7px 12px;border-radius:30px;background:#000a}
#fs:not(.buka){display:none}
#cerita{gap:10px;padding-bottom:8px;scrollbar-width:none;margin-bottom:12px}
.st{position:relative;flex:0 0 108px;height:184px;margin:0;padding:0;border-radius:18px;overflow:hidden;background:#2b2d36;scroll-snap-align:start;text-align:left}
.st>img,.st>video{width:100%;height:100%;object-fit:cover;pointer-events:none}
.st .teks{display:grid;place-items:center;height:100%;padding:10px;text-align:center;background:linear-gradient(160deg,#5b4636,#a07a62);overflow:hidden}
.st .ava{position:absolute;left:8px;top:8px;width:40px;height:40px;border-radius:50%;border:3px solid #25d366;background:#123;display:grid;place-items:center;object-fit:cover}
.st .nama{position:absolute;left:0;right:0;bottom:0;padding:20px 8px 8px;font-size:12px;background:linear-gradient(transparent,#000c);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st .tambah{position:absolute;left:34px;top:34px;width:22px;height:22px;border-radius:50%;background:#25d366;color:#000;display:grid;place-items:center;font-size:18px;line-height:1}
#lihat{position:fixed;inset:0;z-index:20;background:#000;color:#fff;display:flex;flex-direction:column}
.lh-bar{display:flex;gap:4px;padding:10px 8px 6px}
.lh-bar i{flex:1;height:3px;border-radius:3px;background:#fff4;overflow:hidden}
.lh-bar b{display:block;height:100%;width:0;background:#fff}
.lh-atas{display:flex;align-items:center;gap:10px;padding:4px 10px}
.lh-atas div{flex:1;line-height:1.3}
.lh-atas button{margin:0;padding:6px 11px;background:none;border:0;box-shadow:none;font-size:18px}
.lh-media{position:relative;flex:1;min-height:0;display:grid;place-items:center}
.lh-media>img,.lh-media>video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.lh-media p{padding:24px;font-size:24px;text-align:center}
.lh-bawah{padding:10px 16px 20px;text-align:center;min-height:60px;overflow-wrap:anywhere}
.lh-lihat{font-size:13px;color:#bbb;margin-top:8px}
</style>`);

// Video profil: ukuran pas + tombol suara
const berandaSebelumStatus = beranda;
beranda = async (asli, admin) => {
  const h = await berandaSebelumStatus(asli, admin);
  return {
    html: h.html,
    pasang() {
      h.pasang?.();
      const v = $(".profil-video>video");
      if (!v) return;
      const bingkai = document.createElement("div");
      bingkai.className = "bingkai";
      v.before(bingkai);
      bingkai.innerHTML = `<button type="button" class="suara">🔇 Suara</button>`;
      bingkai.prepend(v);
      v.play().catch(() => {});
      bingkai.lastChild.onclick = (e) => {
        v.muted = !v.muted;
        e.target.textContent = v.muted ? "🔇 Suara" : "🔊 Suara";
        v.play().catch(() => {});
      };
      $("#fs [name=deskripsi]")?.removeAttribute("required");
    },
  };
};

// Daftar status (menimpa muatSosial lama dari pintar.js)
muatSosial = async (admin) => {
  if (!$("#cerita")) return;
  const [s, m, { data: { user } }] = await Promise.all([
    db.from("stories").select("*").gt("created_at", new Date(Date.now() - UMUR).toISOString()).order("created_at"),
    db.from("sosmed").select("*").order("id"),
    db.auth.getUser(),
  ]);
  if (!$("#cerita")) return;

  const grup = new Map();
  (s.data || []).forEach((c) => grup.set(c.user_id, [...(grup.get(c.user_id) || []), c]));
  const punyaku = grup.get(user?.id) || [];
  grup.delete(user?.id);
  const lain = [...grup.values()].reverse();
  const fotoku = aman(user?.user_metadata?.foto) || CONFIG.logo;

  const sampul = (c) => !c ? `<div class="teks"></div>`
    : !c.media ? `<div class="teks">${esc(c.deskripsi)}</div>`
    : c.video ? `<video src="${aman(c.media)}#t=0.5" muted playsinline preload="metadata"></video>`
    : `<img src="${aman(c.media)}" alt="">`;

  $("#cerita").innerHTML =
    `<div class="st" data-saya role="button">${sampul(punyaku.at(-1))}<img class="ava" src="${fotoku}" alt=""><span class="tambah" data-tambah>+</span><span class="nama">Status saya</span></div>` +
    lain.map((g, i) => `<div class="st" data-g="${i}" role="button">${sampul(g.at(-1))}<span class="ava">${esc(g[0].username?.[0]?.toUpperCase())}</span><span class="nama">${esc(g[0].username)}</span></div>`).join("");

  const bukaForm = () => {
    if (!cekAkses("membagikan status")) return;
    $("#fs").classList.toggle("buka");
  };
  $("[data-saya]").onclick = (e) => {
    if (e.target.closest("[data-tambah]") || !punyaku.length) return bukaForm();
    lihatStatus(punyaku, "Status saya", user, admin);
  };
  document.querySelectorAll("[data-g]").forEach((el) => {
    el.onclick = () => {
      const g = lain[el.dataset.g];
      lihatStatus(g, g[0].username, user, admin);
    };
  });

  $("#sosmed").innerHTML = (m.data || []).map((x) => `<div class="kartu baris"><a class="tombol" target="_blank" rel="noopener" href="${aman(x.url)}">${esc(x.jenis)}</a>
    ${admin ? `<label class="cek"><input type="checkbox" data-pub="${x.id}" ${x.publik ? "checked" : ""}> Member bisa lihat</label><button class="bahaya" data-hm="${x.id}">Hapus</button>` : ""}</div>`).join("");
  const aksi = async (q) => { await ambil(q); muatSosial(admin); };
  document.querySelectorAll("[data-hm]").forEach((b) => (b.onclick = () => aksi(db.from("sosmed").delete().eq("id", b.dataset.hm))));
  document.querySelectorAll("[data-pub]").forEach((b) => (b.onchange = () => aksi(db.from("sosmed").update({ publik: b.checked }).eq("id", b.dataset.pub))));
};

// Tampilan layar penuh
function lihatStatus(daftar, nama, user, admin) {
  $("#lihat")?.remove();
  const profil = $(".profil-video video");
  if (profil) { profil.muted = true; const t = $(".suara"); if (t) t.textContent = "🔇 Suara"; }

  document.body.insertAdjacentHTML("beforeend", `<div id="lihat">
    <div class="lh-bar">${daftar.map(() => "<i><b></b></i>").join("")}</div>
    <div class="lh-atas"><button type="button" id="lh-balik">←</button><div><b>${esc(nama)}</b><p class="kecil" id="lh-waktu"></p></div><button type="button" id="lh-hapus">🗑️</button></div>
    <div class="lh-media" id="lh-media"></div>
    <div class="lh-bawah"><p id="lh-teks"></p><p class="lh-lihat" id="lh-jumlah"></p></div></div>`);

  const layar = $("#lihat"), bar = layar.querySelectorAll(".lh-bar b");
  let n = 0, timer;
  const tutup = () => {
    clearInterval(timer);
    layar.remove();
    window.removeEventListener("hashchange", tutup);
  };
  window.addEventListener("hashchange", tutup);

  const tampil = (i) => {
    clearInterval(timer);
    if (i >= daftar.length) return tutup();
    n = Math.max(0, i);
    const c = daftar[n], milik = c.user_id === user?.id;
    bar.forEach((b, k) => (b.style.width = k < n ? "100%" : "0"));
    $("#lh-waktu").textContent = tgl(c.created_at);
    $("#lh-teks").textContent = c.media ? c.deskripsi || "" : "";
    $("#lh-hapus").hidden = !(admin || milik);
    $("#lh-jumlah").textContent = "";

    const wadah = $("#lh-media");
    wadah.innerHTML = !c.media ? `<p>${esc(c.deskripsi)}</p>`
      : c.video ? `<video src="${aman(c.media)}" autoplay playsinline></video>`
      : `<img src="${aman(c.media)}" alt="">`;

    const v = wadah.querySelector("video");
    if (v) {
      // Dipanggil langsung dari ketukan, jadi boleh bersuara
      v.play().catch(() => { v.muted = true; v.play().catch(() => {}); toast("Ketuk tengah layar untuk suara"); });
      v.ontimeupdate = () => (bar[n].style.width = (v.currentTime / v.duration) * 100 + "%");
      v.onended = () => tampil(n + 1);
    } else {
      let p = 0;
      timer = setInterval(() => {
        bar[n].style.width = ++p + "%";
        if (p >= 100) tampil(n + 1);
      }, 60);
    }

    // Jumlah dilihat (butuh tabel story_views, kalau belum ada diabaikan)
    if (milik) {
      db.from("story_views").select("*", { count: "exact", head: true }).eq("story_id", String(c.id))
        .then(({ count, error }) => { if (!error && daftar[n] === c && $("#lh-jumlah")) $("#lh-jumlah").textContent = `👁 ${count}x dilihat`; });
    } else if (user) {
      db.from("story_views").upsert({ story_id: String(c.id), viewer_id: user.id }, { ignoreDuplicates: true }).then(() => {});
    }
  };

  $("#lh-balik").onclick = tutup;
  $("#lh-hapus").onclick = async () => {
    if (!confirm("Hapus status ini?")) return;
    await ambil(db.from("stories").delete().eq("id", daftar[n].id));
    tutup();
    muatSosial(admin);
  };
  // Ketuk kiri = sebelumnya, kanan = berikutnya, tengah = nyalakan suara
  $("#lh-media").onclick = (e) => {
    const x = e.clientX / window.innerWidth, v = layar.querySelector("video");
    if (x < 0.3) tampil(n - 1);
    else if (x > 0.7 || !v) tampil(n + 1);
    else { v.muted = false; v.play().catch(() => {}); }
  };
  tampil(0);
}
