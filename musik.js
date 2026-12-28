// Halaman Musik: cari lagu online (Audius) dan putar file dari perangkat. Muat SETELAH fitur.js
const AUDIUS = "https://api.audius.co/v1";
const apl = () => "app_name=NIZARSTORE" + (CONFIG.music.audiusKey ? "&api_key=" + CONFIG.music.audiusKey : "");
let mTab = "online", mCari = "", mUrut = "baru", mTampil = [], antre = [], posisi = 0, urlLokal, lokal = [], online = [], nomorCari = 0, offset = 0, adaLagi = false;
let suka = [];
try { suka = JSON.parse(localStorage.getItem("nizar-suka")) || []; } catch (e) {}

const durasi = (d) => (d ? `${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, "0")}` : "--:--");

// Simpanan file di perangkat (IndexedDB), tidak diunggah ke mana pun
const bukaDB = () => new Promise((ok, gagal) => {
  const r = indexedDB.open("nizar-musik", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("lagu", { keyPath: "id" });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => gagal(r.error);
});
async function gudang(mode, aksi) {
  const d = await bukaDB();
  return new Promise((ok, gagal) => {
    const t = d.transaction("lagu", mode), r = aksi(t.objectStore("lagu"));
    t.oncomplete = () => { d.close(); ok(r?.result); };
    t.onerror = t.onabort = () => { d.close(); gagal(t.error); };
  });
}

function mainkan(i) {
  if (!antre.length) return;
  posisi = (i + antre.length) % antre.length;
  const l = antre[posisi];
  if (urlLokal) URL.revokeObjectURL(urlLokal);
  urlLokal = l.file ? URL.createObjectURL(l.file) : null;
  const url = urlLokal || l.url;
  pemutar();
  const a = $("#pm-audio");
  if (!$("#pm-lanjut")) {
    $("#pm-ulang").insertAdjacentHTML("afterend", `<button type="button" id="pm-lanjut" class="garis" aria-label="Lagu berikutnya">${ikon("lanjut")}</button>`);
    $("#pm-lanjut").onclick = () => mainkan(posisi + 1);
    // Lanjut otomatis hanya untuk lagu dari halaman Musik
    a.addEventListener("ended", () => { if (a.src === a.dataset.antre) mainkan(posisi + 1); });
  }
  putar({ url, judul: `${l.judul} - ${l.artis}`, thumbnail: l.foto });
  a.dataset.antre = a.src;
}

function gambarDaftar() {
  const el = $("#m-daftar");
  if (!el) return;
  mTampil = [...(mTab === "online" ? online : lokal)];
  if (mTab === "file" && mCari) mTampil = mTampil.filter((l) => (l.judul + l.artis).toLowerCase().includes(mCari.toLowerCase()));
  if (mUrut === "judul") mTampil.sort((a, b) => a.judul.localeCompare(b.judul));
  if (mUrut === "suka") mTampil = mTampil.filter((l) => suka.includes(l.id));
  $("#m-jumlah").textContent = `${mTampil.length} lagu`;
  el.innerHTML = mTampil.map((l, i) => `<div class="baris-lagu"><button type="button" class="isi-lagu" data-m="${i}">
      <span class="gambar">${l.foto ? `<img src="${aman(l.foto)}" alt="" loading="lazy">` : ikon("backsound")}</span>
      <span><b>${esc(l.judul)}</b><small>${esc(l.artis)} · <span data-d="${esc(l.id)}">${durasi(l.durasi)}</span></small></span></button>
      <button type="button" class="suka ${suka.includes(l.id) ? "ya" : ""}" data-s="${i}" aria-label="Suka">${ikon("hati")}</button></div>`).join("")
    || `<p class="kecil">${mTab === "file" ? "Belum ada lagu. Tekan tombol pilih di atas." : "Tidak ada lagu."}</p>`;
  if (mTab === "online") {
    if (adaLagi) el.insertAdjacentHTML("beforeend", `<button type="button" id="m-lagi">Muat lebih banyak</button>`);
    if (mCari) el.insertAdjacentHTML("beforeend", `<a class="tombol" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(mCari)}">Cari di YouTube</a>`);
    if ($("#m-lagi")) $("#m-lagi").onclick = (e) => { e.currentTarget.disabled = true; cariOnline(true); };
  }
  el.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { antre = mTampil; mainkan(+b.dataset.m); }));
  el.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => {
    const id = mTampil[b.dataset.s].id;
    suka = suka.includes(id) ? suka.filter((x) => x !== id) : [...suka, id];
    localStorage.setItem("nizar-suka", JSON.stringify(suka));
    gambarDaftar();
  }));
}

// lanjut = true berarti memuat halaman hasil berikutnya
async function cariOnline(lanjut) {
  const no = ++nomorCari, el = $("#m-daftar"), tambah = lanjut === true;
  if (!el) return;
  if (!tambah) { offset = 0; online = []; adaLagi = false; el.innerHTML = `<div class="sk"></div>`; }
  try {
    let q = db.from("lagu").select("*").eq("status", "publik").order("created_at", { ascending: false });
    if (mCari) q = q.ilike("judul", `%${mCari}%`);
    const halaman = `limit=100&offset=${offset}&${apl()}`;
    const [d, toko] = await Promise.all([
      json(mCari ? `${AUDIUS}/tracks/search?query=${encodeURIComponent(mCari)}&${halaman}` : `${AUDIUS}/tracks/trending?${halaman}`).catch(() => null),
      tambah ? { data: [] } : q,
    ]);
    if (no !== nomorCari) return;
    const punyaToko = (toko.data || []).map((l) => ({ id: "s-" + l.id, judul: l.judul, artis: l.pengunggah || "NIZAR STORE", durasi: 0, foto: l.thumbnail, url: l.url }));
    if (!d && !punyaToko.length) throw 0;
    const ada = new Set(online.map((l) => l.id));
    const baru = (d?.data || []).filter((t) => t.is_streamable !== false && !t.is_stream_gated && !ada.has("a-" + t.id)).map((t) => ({
      id: "a-" + t.id, judul: t.title, artis: t.user?.name || "Tanpa nama artis", durasi: t.duration,
      foto: t.artwork?.["150x150"], url: `${AUDIUS}/tracks/${t.id}/stream?${apl()}`,
    }));
    online = [...online, ...punyaToko, ...baru];
    offset += 100;
    adaLagi = d?.data?.length === 100 && baru.length > 0;
    if (mTab === "online") gambarDaftar();
  } catch (e) {
    if (no !== nomorCari || mTab !== "online" || !$("#m-daftar")) return;
    if (tambah) { toast("Gagal memuat lagu berikutnya"); gambarDaftar(); }
    else $("#m-daftar").innerHTML = `<p class="kartu">Pencarian online gagal. Cek internet lalu coba lagi.</p>`;
  }
}

async function ukurDurasi() {
  for (const l of lokal.filter((x) => !x.durasi)) {
    const url = URL.createObjectURL(l.file), a = new Audio();
    l.durasi = await new Promise((ok) => {
      a.preload = "metadata";
      a.onloadedmetadata = () => ok(a.duration);
      a.onerror = () => ok(0);
      setTimeout(() => ok(0), 4000);
      a.src = url;
    });
    a.removeAttribute("src");
    URL.revokeObjectURL(url);
    const el = document.querySelector(`[data-d="${CSS.escape(l.id)}"]`);
    if (el) el.textContent = durasi(l.durasi);
    gudang("readwrite", (s) => s.put(l)).catch(() => {});
  }
}

async function tambahFile(files) {
  const audio = files.filter((f) => f.type.startsWith("audio") || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(f.name));
  if (!audio.length) return toast("Tidak ada file lagu yang ditemukan");
  const baru = audio.map((file) => {
    const nama = file.name.replace(/\.[^.]+$/, ""), [artis, ...sisa] = nama.split(" - ");
    return { id: `f-${file.name}-${file.size}`, judul: sisa.join(" - ") || nama, artis: sisa.length ? artis : "Tanpa nama artis", durasi: 0, file };
  });
  const ada = new Set(baru.map((l) => l.id));
  lokal = [...baru, ...lokal.filter((l) => !ada.has(l.id))];
  gambarDaftar();
  toast(`${baru.length} lagu ditemukan`);
  try { await gudang("readwrite", (s) => { baru.forEach((l) => s.put(l)); }); }
  catch (e) { toast("Memori browser penuh, sebagian lagu tidak tersimpan"); }
  ukurDurasi();
}

async function pindaiFolder() {
  try {
    const akar = await window.showDirectoryPicker(), files = [];
    toast("Memindai lagu...");
    const jelajah = async (folder) => {
      for await (const x of folder.values()) {
        try {
          if (x.kind === "directory") await jelajah(x);
          else if (/\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(x.name)) files.push(await x.getFile());
        } catch (e) {}
      }
    };
    await jelajah(akar);
    await tambahFile(files);
  } catch (e) { if (e.name !== "AbortError") toast("Folder tidak bisa dibuka. Pakai tombol Pilih lagu."); }
}

async function halamanMusik() {
  if (!lokal.length) lokal = (await gudang("readonly", (s) => s.getAll()).catch(() => [])) || [];
  const tab = (k, n) => `<button type="button" data-tab="${k}" class="${mTab === k ? "nyala" : ""}">${n}</button>`;
  return {
    html: `<section class="musik-atas">${ikon("backsound")}<h1>Lagu kamu</h1><p id="m-jumlah">0 lagu</p><small>versi 3</small></section>
      <div class="dua-tombol"><button type="button" id="m-putar">${ikon("putar")} Putar</button><button type="button" id="m-acak" class="garis">${ikon("acak")} Acak</button></div>
      <div class="tab">${tab("online", "Semua")}${tab("file", "File sendiri")}</div>
      <div id="m-pilih" ${mTab === "file" ? "" : "hidden"}>
        <p class="kecil">Izinkan akses dengan memilih folder atau lagu. File hanya dibaca di perangkatmu, tidak diunggah.</p>
        ${window.showDirectoryPicker ? `<button type="button" id="m-folder">Pindai folder</button>` : ""}
        <button type="button" id="m-file">Pilih lagu</button><button type="button" id="m-kosong" class="garis">Kosongkan</button>
        <input type="file" id="m-input" accept="audio/*" multiple hidden></div>
      <input id="m-cari" type="search" placeholder="Cari judul atau artis" aria-label="Cari lagu" value="${esc(mCari)}">
      <select id="m-urut" aria-label="Urutkan"><option value="baru">Baru masuk</option><option value="judul">Judul A-Z</option><option value="suka">Disukai</option></select>
      <div id="m-daftar"></div>
      <a class="tombol" href="#backsound">${ikon("upload")} Upload atau request lagu</a>`,
    pasang() {
      $("#m-urut").value = mUrut;
      $("#m-urut").onchange = (e) => { mUrut = e.target.value; gambarDaftar(); };
      let jeda;
      $("#m-cari").oninput = (e) => {
        mCari = e.target.value.trim();
        clearTimeout(jeda);
        if (mTab === "file") gambarDaftar(); else jeda = setTimeout(cariOnline, 450);
      };
      document.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => {
        clearTimeout(jeda);
        mTab = b.dataset.tab;
        document.querySelectorAll("[data-tab]").forEach((x) => x.classList.toggle("nyala", x === b));
        $("#m-pilih").hidden = mTab !== "file";
        if (mTab === "file") gambarDaftar(); else cariOnline();
      }));
      $("#m-putar").onclick = () => { antre = mTampil; mainkan(0); };
      $("#m-acak").onclick = () => {
        antre = [...mTampil];
        for (let i = antre.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [antre[i], antre[j]] = [antre[j], antre[i]]; }
        mainkan(0);
      };
      if ($("#m-folder")) $("#m-folder").onclick = pindaiFolder;
      $("#m-file").onclick = () => $("#m-input").click();
      $("#m-input").onchange = (e) => { tambahFile([...e.target.files]); e.target.value = ""; };
      $("#m-kosong").onclick = async () => {
        if (!confirm("Kosongkan daftar? File asli di perangkat tidak terhapus.")) return;
        await gudang("readwrite", (s) => s.clear()).catch(() => {});
        lokal = [];
        gambarDaftar();
      };
      if (mTab === "file") { gambarDaftar(); ukurDurasi(); } else cariOnline();
    },
  };
}

P.lanjut = "M5 5l9 7-9 7zM18 5v14";
P.acak = "M16 4h4v4M4 20L20 4M20 16v4h-4M15 15l5 5M4 4l5 5";
P.musik = P.backsound;
const menuSebelumMusik = pasangMenu;
pasangMenu = (admin) => {
  if ($(".bawah")) return;
  menuSebelumMusik(admin);
  document.querySelectorAll('a[href="#backsound"]').forEach((a) => a.remove());
  $("#lembar").insertAdjacentHTML("beforeend", I("", "musik", "Musik"));
  $("aside nav #logout").insertAdjacentHTML("beforebegin", I("", "musik", "Musik"));
  hiasMenu();
};
const jalankanSebelumMusik = jalankan;
jalankan = (halaman) => {
  halaman.musik = halamanMusik;
  return jalankanSebelumMusik(halaman);
};
