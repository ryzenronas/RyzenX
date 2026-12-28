const salin = (teks) => navigator.clipboard.writeText(teks).then(() => toast("Disalin"));
let cacheBerita = { waktu: 0, html: "" };
async function berita() {
  if (Date.now() - cacheBerita.waktu < 300000) return cacheBerita.html;
  try {
    const r = await fetch("/berita.xml?t=" + Date.now(), { cache: "no-store" });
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
  const nama = user?.user_metadata?.username || user?.email.split("@")[0] || "Tamu";
  return {
    html: `${banner()}<section class="profil-video"><div class="sapa"><img src="${aman(user?.user_metadata?.foto) || CONFIG.logo}" alt=""><div>Halo,<h2>${esc(nama)}</h2><span class="lencana">${!user ? "TAMU" : admin ? "ADMIN" : "MEMBER"}</span><p id="waktu">${new Date().toLocaleString("id-ID")}</p></div></div></section>${h.html.replace(/<img class="banner"[^>]*>/, "")}<div class="baris"><h2>Berita Terkini · Antara News</h2><button type="button" class="garis" id="segar">${ikon("segar")} Refresh</button></div><div class="geser" id="berita">${b}</div>`,
    pasang() {
      h.pasang?.();
      $("#segar").onclick = async (e) => {
        const tombol = e.currentTarget;
        tombol.disabled = true;
        const lama = cacheBerita.html;
        cacheBerita.waktu = 0;
        const baru = await berita();
        if ($("#berita")) $("#berita").innerHTML = baru;
        toast(!cacheBerita.waktu ? "Berita gagal diambil" : baru === lama ? "Belum ada berita yang lebih baru" : "Berita diperbarui");
        tombol.disabled = false;
      };
    },
  };
}
setInterval(() => { const w = $("#waktu"); if (w) w.textContent = new Date().toLocaleString("id-ID"); }, 1000);

async function halamanGenerator(admin) {
  const trx = admin ? `<form id="trx" class="kartu"><h2>Teks TRX Selesai</h2><label>Nama barang<input name="n" required></label><label>Spek barang<input name="s" required></label><label>Harga<input name="h" required></label><button>Buat teks</button></form>` : "";
  return {
    html: `<h1>Generator</h1>${trx}
    <form id="panjang" class="kartu"><h2>Long Text</h2><label>Kata<input name="k" required></label><label>Jumlah baris<input name="j" type="number" min="1" required></label><button>Buat</button></form>
    <div id="hasil"></div>
    <a class="kartu tautan" href="#qr">${ikon("qr")} Buat QR dari link, foto, atau video</a>
    <a class="kartu tautan" href="#upload">${ikon("upload")} Upload file jadi link</a>`,
    pasang() {
      const tampil = (teks) => {
        $("#hasil").innerHTML = `<div class="kartu"><textarea rows="10" readonly></textarea><button id="salin">Salin</button></div>`;
        $("#hasil textarea").value = teks;
        $("#salin").onclick = () => salin(teks);
      };
      if (admin) $("#trx").onsubmit = (e) => {
        e.preventDefault();
        const f = e.target.elements;
        tampil(`╭━━━〔 *TRX DONE* 〕━━━╮\n\nTerima Kasih Telah Mempercayai\n*NIZAR STORE* \n\n*Nama Barang :* ${f.n.value}\n*Spek Barang :* ${f.s.value}\n*Harga :* ${f.h.value}\n\n╰━━━━━━━━━━━━━━━━━━╯\n\n*NO REFF!*\n*Garansi Jika Kendala : 3 AHAD*\n\nBy : *NIZAR STORE*\nhttps://nizarrrnsstore.netlify.app\n\n*Ditunggu Next Ordernya!* `);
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
    html: `<section class="dl-head"><span class="eyebrow">MEDIA DOWNLOADER</span><h1>TIKTOK DOWNLOADER</h1><p>Download dan preview media TikTok dengan mudah.</p></section>
      <form id="dl" class="kartu dl-card">
        <label>TAUTAN TIKTOK<input name="u" type="url" placeholder="https://www.tiktok.com/@user/video/..." required></label>
        <span class="field-title">PILIH FORMAT</span>
        <div class="format-grid"><label class="format-option"><input type="radio" name="format" value="mp4" checked><span class="format-icon">MP4</span><b>MP4</b><small>Video</small></label><label class="format-option"><input type="radio" name="format" value="mp3"><span class="format-icon">MP3</span><b>MP3</b><small>Audio</small></label></div>
        <button class="dl-submit" type="submit">DOWNLOAD</button><p id="dl-status" class="dl-status" aria-live="polite">Masukkan tautan TikTok untuk memulai.</p>
      </form><section id="hasil" class="dl-result"></section>` ,
    pasang() {
      const form = $("#dl");
      form.onsubmit = async (e) => {
        e.preventDefault();
        const url = form.elements.u.value.trim(), format = form.elements.format.value;
        const status = $("#dl-status"), hasil = $("#hasil"), submit = form.querySelector("button[type=submit]");
        submit.disabled = true; status.textContent = "Sedang memproses tautan..."; hasil.innerHTML = `<div class="sk"></div>`;
        try {
          const response = await fetch(`/tik?hd=1&url=${encodeURIComponent(url)}`);
          if (!response.ok) throw new Error("Server downloader tidak merespons.");
          const json = await response.json();
          if (json.code !== 0 || !json.data) throw new Error(json.msg || "Media tidak ditemukan.");
          const d = json.data;
          const safeUrl = (value) => { try { const u = new URL(value?.startsWith("/") ? "https://www.tikwm.com" + value : value); return /^https?:$/.test(u.protocol) ? u.href : ""; } catch { return ""; } };
          const videoUrl = safeUrl(d.hdplay || d.play || d.wmplay);
          const audioUrl = safeUrl(d.music);
          const mediaUrl = format === "mp3" ? audioUrl : videoUrl;
          if (!mediaUrl) throw new Error(format === "mp3" ? "Audio tidak tersedia untuk tautan ini." : "Video tidak tersedia untuk tautan ini.");
          const title = esc(d.title || "Media TikTok");
          const poster = safeUrl(d.cover || d.origin_cover || d.ai_dynamic_cover);
          hasil.innerHTML = `<section class="kartu dl-preview"><span class="eyebrow">PREVIEW</span><h2>Preview ${format.toUpperCase()}</h2><div class="dl-meta"><b>${title}</b><small>${format === "mp4" ? "Video" : "Audio"} · Siap disimpan</small></div>${format === "mp4" ? `<video controls playsinline preload="metadata" ${poster ? `poster="${esc(poster)}"` : ""} src="${esc(mediaUrl)}"></video>` : `<audio controls preload="metadata" src="${esc(mediaUrl)}"></audio>`}<a class="tombol dl-save" href="${esc(mediaUrl)}" download="Nizar_Downloader.${format}" target="_blank" rel="noopener">SIMPAN FILE</a></section>`;
          status.textContent = "Berhasil diproses! Preview tersedia di bawah.";
        } catch (err) {
          hasil.innerHTML = ""; status.textContent = err.message || "Gagal mengambil media.";
        } finally { submit.disabled = false; }
      };
    },
  };
}

async function halamanUpload() {
  return {
    html: `<section class="dl-head"><span class="eyebrow">CLOUD STORAGE</span><h1>UPLOAD FILE</h1><p>Unggah file dan dapatkan tautan CDN.</p></section>
      <section class="kartu cdn-card"><form id="cdn-form"><label class="drop-zone" id="cdn-drop"><input id="cdn-file" name="file" type="file" required><span class="drop-symbol">${ikon("upload")}</span><b>Drag file ke sini</b><small>atau ketuk untuk memilih file dari perangkat</small><span id="cdn-name" class="cdn-name">Belum ada file dipilih</span></label><button class="dl-submit" type="submit">UPLOAD</button><div class="upload-track" id="cdn-track" hidden><i></i></div><p id="cdn-status" class="dl-status">File akan diunggah otomatis setelah tombol Upload ditekan.</p><div id="cdn-result"></div></form></section>`,
    pasang() {
      const input = $("#cdn-file"), drop = $("#cdn-drop"), form = $("#cdn-form");
      const showFile = () => { $("#cdn-name").textContent = input.files[0]?.name || "Belum ada file dipilih"; };
      input.addEventListener("change", showFile);
      ["dragenter", "dragover"].forEach(type => drop.addEventListener(type, e => { e.preventDefault(); drop.classList.add("dragging"); }));
      ["dragleave", "drop"].forEach(type => drop.addEventListener(type, e => { e.preventDefault(); drop.classList.remove("dragging"); }));
      drop.addEventListener("drop", e => { if (e.dataTransfer.files.length) { input.files = e.dataTransfer.files; showFile(); } });
      form.onsubmit = async e => {
        e.preventDefault();
        const file = input.files[0]; if (!file) return;
        const button = form.querySelector("button[type=submit]"), status = $("#cdn-status"), result = $("#cdn-result"), track = $("#cdn-track");
        button.disabled = true; track.hidden = false; status.textContent = "Mengunggah file, mohon tunggu..."; result.innerHTML = "";
        try {
          const data = new FormData(); data.append("file", file);
          const response = await fetch("https://cdn.zass.in/upload", { method: "POST", body: data });
          const json = await response.json();
          if (!response.ok || !json.success || !json.url) throw new Error(json.error || "Upload gagal.");
          result.innerHTML = `<div class="cdn-result"><b>Upload berhasil</b><input id="cdn-url" readonly value="${esc(json.url)}"><button type="button" id="cdn-copy">SALIN LINK</button><small>${esc(json.fileName || file.name)} · ${(Number(json.size || file.size) / 1024 / 1024).toFixed(2)} MB</small></div>`;
          $("#cdn-copy").onclick = async () => { try { await navigator.clipboard.writeText(json.url); toast("Link berhasil disalin"); } catch { $("#cdn-url").select(); document.execCommand("copy"); toast("Link disalin"); } };
          status.textContent = "Selesai! Link file kamu sudah tersedia.";
        } catch (err) { status.textContent = err.message || "Upload gagal. Coba lagi."; }
        finally { button.disabled = false; track.hidden = true; }
      };
    },
  };
}

async function halamanTampilan() {
  return {
    html: `<section class="dl-head"><span class="eyebrow">PERSONALISASI</span><h1>TAMPILAN WEBSITE</h1><p>Atur aksen warna dan tingkat blur glassmorphism.</p></section><section class="kartu appearance-card"><label>Warna aksen<input id="theme-color" type="color" value="${esc(localStorage.getItem("ryzen-accent") || "#e8ecf4")}"></label><label>Tingkat blur <b id="blur-value">${Number(localStorage.getItem("ryzen-blur") || 18)} px</b><input id="blur-range" type="range" min="0" max="40" value="${Number(localStorage.getItem("ryzen-blur") || 18)}"></label><div class="glass-demo"><b>GLASS + NEUMORPHISM</b><p>Contoh tampilan kartu</p></div><button id="theme-reset" class="garis" type="button">RESET TAMPILAN</button></section>`,
    pasang() {
      const color = $("#theme-color"), range = $("#blur-range"), value = $("#blur-value");
      const apply = () => { document.documentElement.style.setProperty("--accent", color.value); document.documentElement.style.setProperty("--glass-blur", range.value + "px"); value.textContent = range.value + " px"; localStorage.setItem("ryzen-accent", color.value); localStorage.setItem("ryzen-blur", range.value); };
      color.oninput = apply; range.oninput = apply; apply();
      $("#theme-reset").onclick = () => { color.value = "#e8ecf4"; range.value = "18"; apply(); };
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
 
