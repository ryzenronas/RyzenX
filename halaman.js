const salin = (teks) => navigator.clipboard.writeText(teks).then(() => toast("Disalin"));
let cacheBerita = { waktu: 0, html: "" };
async function berita() {
  if (Date.now() - cacheBerita.waktu < 300000) return cacheBerita.html;
  try {
    const r = await fetch("/berita.xml");
    if (!r.ok) throw 0;
    const x = new DOMParser().parseFromString(await r.text(), "text/xml");
    const html = [...x.querySelectorAll("item")].slice(0, 8).map((i) => {
      const t = (n) => i.querySelector(n)?.textContent || "";
      const foto = i.querySelector("enclosure")?.getAttribute("url") || t("description").match(/src="([^"]+)"/)?.[1] || "";
      return `<a class="kartu berita" target="_blank" rel="noopener" href="${aman(t("link").trim())}">${aman(foto) ? `<img src="${aman(foto)}" alt="">` : ""}<b>${esc(t("title"))}</b></a>`;
    }).join("");
    cacheBerita = { waktu: Date.now(), html };
    return html;
  } catch (e) { return `<p class="kartu">Berita belum bisa dimuat.</p>`; }
}
async function beranda(asli, admin) {
  const [h, b, { data: { user } }] = await Promise.all([asli(), berita(), db.auth.getUser()]);
  const nama = user.user_metadata?.username || user.email.split("@")[0];
  return {
    html: `${banner()}<section class="kartu sapa"><img src="${aman(user.user_metadata?.foto) || CONFIG.logo}" alt=""><div>Halo,<h2>${esc(nama)}</h2><span class="lencana">${admin ? "ADMIN" : "MEMBER"}</span></div></section>
      <p class="kartu" id="waktu">${new Date().toLocaleString("id-ID")}</p>${h.html.replace(/<img class="banner"[^>]*>/, "")}<h2>Berita Terkini · Antara News</h2><div class="geser">${b}</div>`,
    pasang: h.pasang,
  };
}
setInterval(() => { const w = $("#waktu"); if (w) w.textContent = new Date().toLocaleString("id-ID"); }, 1000);

async function halamanGenerator(admin) {
  const trx = admin ? `<form id="trx" class="kartu"><h2>Teks TRX Selesai</h2><label>Nama barang<input name="n" required></label><label>Spek barang<input name="s" required></label><label>Harga<input name="h" required></label><button>Buat teks</button></form>` : "";
  return {
    html: `<h1>Generator</h1>${trx}
    <form id="panjang" class="kartu"><h2>Long Text</h2><label>Kata<input name="k" required></label><label>Jumlah baris<input name="j" type="number" min="1" required></label><button>Buat</button></form>
    <div id="hasil"></div>
    <a class="kartu tautan" href="#qr">🔳 Buat QR dari link, foto, atau video</a>
    <a class="kartu tautan" href="https://cdn.zass.in/" target="_blank" rel="noopener">☁️ Upload file ke cdn.zass.in</a>`,
    pasang() {
      const tampil = (teks) => {
        $("#hasil").innerHTML = `<div class="kartu"><textarea rows="10" readonly></textarea><button id="salin">Salin</button></div>`;
        $("#hasil textarea").value = teks;
        $("#salin").onclick = () => salin(teks);
      };
      if (admin) $("#trx").onsubmit = (e) => {
        e.preventDefault();
        const f = e.target.elements;
        tampil(`╭━━━〔 ✅ *TRX DONE* ✅ 〕━━━╮\n\nTerima Kasih Telah Mempercayai\n👑 *NIZAR STORE* 👑\n\n📦 *Nama Barang :* ${f.n.value}\n📋 *Spek Barang :* ${f.s.value}\n💰 *Harga :* ${f.h.value}\n\n╰━━━━━━━━━━━━━━━━━━╯\n\n⚠️ *NO REFF!*\n🛡️ *Garansi Jika Kendala : 3 AHAD*\n\nBy : *NIZAR STORE*\n🌐 https://nizarrrnsstore.netlify.app\n\n🔥 *Ditunggu Next Ordernya!* 🔥`);
      };
      $("#panjang").onsubmit = (e) => {
        e.preventDefault();
        const f = e.target.elements, kata = f.k.value, ukur = new TextEncoder();
        const per = ukur.encode(kata + "\n").length;
        const n = Math.min(Number(f.j.value), Math.floor(6901 / per));
        if (n < Number(f.j.value)) toast(`Dibatasi ${n} baris (maks 6900 byte)`);
        tampil(Array(n).fill(kata).join("\n"));
      };
    },
  };
}
async function halamanDownloader() {
  return {
    html: `<h1>Downloader TikTok</h1><form id="dl" class="kartu"><label>Link TikTok<input name="u" type="url" required></label><button>Ambil</button></form><div id="hasil"></div>`,
    pasang() {
      $("#dl").onsubmit = async (e) => {
        e.preventDefault();
        $("#hasil").innerHTML = `<div class="sk"></div>`;
        try {
          const r = await (await fetch(`/tik?hd=1&url=${encodeURIComponent(e.target.elements.u.value)}`)).json();
          if (r.code !== 0) throw new Error(r.msg);
          const d = r.data, penuh = (u) => aman(u?.startsWith("/") ? "https://www.tikwm.com" + u : u);
          const t = (u, n) => (penuh(u) ? `<a class="tombol" target="_blank" rel="noopener" href="${penuh(u)}">${n}</a> ` : "");
          const foto = (d.images || []).map((u, i) => t(u, `Foto ${i + 1}`)).join("");
          const live = (d.live_images || []).map((u, i) => t(u, `Live ${i + 1}`)).join("");
          $("#hasil").innerHTML = `<div class="kartu"><p>${esc(d.title)}</p>${foto || t(d.hdplay || d.play, "Video tanpa WM")}${live}${t(d.music, "Audio")}</div>`;
        } catch (err) { $("#hasil").innerHTML = ""; toast("Gagal mengambil video"); }
      };
    },
  };
}
async function halamanAkun() {
  const { data: { user } } = await db.auth.getUser();
  return {
    html: `<h1>My Profile</h1><div class="kartu sapa"><img src="${aman(user.user_metadata?.foto) || CONFIG.logo}" alt=""><div>${esc(user.email)}</div></div>
    <form id="ff" class="kartu"><label>Foto profil baru<input name="f" type="file" accept="image/jpeg,image/png,image/webp" required></label><button>Simpan foto</button></form>
    <form id="fp" class="kartu"><label>Password baru<input name="p" type="password" minlength="8" required></label><button>Ganti password</button></form>`,
    pasang() {
      $("#ff").onsubmit = async (e) => {
        e.preventDefault();
        const foto = await unggah("qr", e.target.elements.f.files[0]);
        const { error } = await db.auth.updateUser({ data: { foto } });
        if (error) return toast(error.message);
        location.reload();
      };
      $("#fp").onsubmit = async (e) => {
        e.preventDefault();
        const { error } = await db.auth.updateUser({ password: e.target.elements.p.value });
        toast(error ? error.message : "Password diganti");
        e.target.reset();
      };
    },
  };
}
const statis = (html) => async () => ({ html });
 
