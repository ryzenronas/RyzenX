// Cuaca, waktu shalat, dan halaman Checker. Muat SETELAH status.js, SEBELUM member.js/admin.js
const LOKASI_KUNCI = "nizar-lokasi";
const SHALAT = [["Fajr", "Subuh"], ["Dhuhr", "Dzuhur"], ["Asr", "Ashar"], ["Maghrib", "Maghrib"], ["Isha", "Isya'"]];
let lokasi = { nama: "Jakarta", lat: -6.2088, lon: 106.8456 };
try { lokasi = JSON.parse(localStorage.getItem(LOKASI_KUNCI)) || lokasi; } catch (e) {}
let dataCuaca, dataShalat;

const json = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error("Server tidak merespons");
  return r.json();
};
// Jam dan tanggal mengikuti zona waktu lokasi yang dipilih
const sekarang = (zona) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
  timeZone: zona, hourCycle: "h23", day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
}).formatToParts(new Date()).map((p) => [p.type, p.value]));

const kodeCuaca = (k) => k === 0 ? ["cerah", "Cerah"] : k <= 2 ? ["cerahawan", "Cerah berawan"] : k === 3 ? ["awan", "Berawan"]
  : k <= 48 ? ["kabut", "Berkabut"] : k <= 57 ? ["hujan", "Gerimis"] : k <= 67 ? ["hujan", "Hujan"] : k <= 77 ? ["salju", "Salju"]
  : k <= 82 ? ["hujan", "Hujan lebat"] : ["petir", "Badai petir"];

async function muatLokasi() {
  if (!$("#w-cuaca")) return;
  const l = lokasi;
  $("#w-nama").textContent = l.nama;
  const tugas = [
    (async () => {
      if (!dataCuaca || dataCuaca.l !== l || Date.now() - dataCuaca.t > 600000) {
        const d = await json(`https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1`);
        dataCuaca = { l, t: Date.now(), d };
      }
      if (l !== lokasi || !$("#w-cuaca")) return;
      const { current: c, daily: h } = dataCuaca.d, [ik, ket] = kodeCuaca(c.weather_code);
      $("#w-cuaca").innerHTML = `<div class="c-utama">${ikon(ik)}<span class="angka">${Math.round(c.temperature_2m)}°C</span><span>${ket}</span></div>
        <p class="kecil">Terasa ${Math.round(c.apparent_temperature)}° · Hujan ${h.precipitation_probability_max[0] ?? 0}% · Lembap ${c.relative_humidity_2m}%</p>`;
    })().catch(() => { if ($("#w-cuaca")) $("#w-cuaca").textContent = "Cuaca gagal dimuat. Cek internet lalu buka ulang."; }),
    muatShalat(l).catch(() => { if ($("#w-shalat")) $("#w-shalat").textContent = "Jadwal shalat gagal dimuat."; }),
  ];
  await Promise.all(tugas);
}

async function muatShalat(l) {
  const zona = dataCuaca?.l === l ? dataCuaca.d.timezone : (await json(`https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}&timezone=auto&forecast_days=1&daily=sunrise`)).timezone;
  const n = sekarang(zona), tanggal = `${n.day}-${n.month}-${n.year}`;
  if (!dataShalat || dataShalat.l !== l || dataShalat.tanggal !== tanggal) {
    // method=20: Kementerian Agama RI
    const d = await json(`https://api.aladhan.com/v1/timings/${tanggal}?latitude=${l.lat}&longitude=${l.lon}&method=20`);
    dataShalat = { l, tanggal, zona, t: d.data.timings };
  }
  detikShalat();
}

let memuatHari;
function detikShalat() {
  const el = $("#w-shalat"), s = dataShalat;
  if (!el || !s || s.l !== lokasi) return;
  const n = sekarang(s.zona), kini = n.hour * 3600 + n.minute * 60 + +n.second;
  if (`${n.day}-${n.month}-${n.year}` !== s.tanggal) {
    if (!memuatHari) memuatHari = muatShalat(s.l).catch(() => {}).finally(() => (memuatHari = null));
    return;
  }
  const detik = (w) => w.slice(0, 2) * 3600 + w.slice(3, 5) * 60;
  let i = SHALAT.findIndex(([k]) => detik(s.t[k]) > kini);
  const besok = i < 0;
  if (besok) i = 0;
  const sisaD = detik(s.t[SHALAT[i][0]]) - kini + (besok ? 86400 : 0);
  const hitung = [sisaD / 3600, (sisaD / 60) % 60, sisaD % 60].map((x) => String(Math.floor(x)).padStart(2, "0")).join(":");
  el.innerHTML = `<p class="kecil">Jam ${n.hour}:${n.minute}:${n.second} · ${SHALAT[i][1]} dalam ${hitung}</p>
    <ul class="mendatar">${SHALAT.map(([k, nama], j) => `<li class="${j === i ? "berikut" : ""}"><span>${nama}</span><b>${s.t[k].slice(0, 5)}</b></li>`).join("")}</ul>`;
}
setInterval(detikShalat, 1000);
setInterval(muatLokasi, 600000);

function gantiLokasi(baru) {
  lokasi = baru;
  localStorage.setItem(LOKASI_KUNCI, JSON.stringify(baru));
  $("#w-cuaca").textContent = $("#w-shalat").textContent = "Memuat...";
  muatLokasi();
}

const widget = () => `<section class="kartu ringkas"><div class="baris"><span>${ikon("lokasi")} <b id="w-nama"></b></span><button type="button" class="garis" id="w-ubah">Set lokasi</button></div>
  <div id="w-form" hidden><form id="w-cari"><input name="q" placeholder="Nama kota atau kecamatan" required aria-label="Nama kota"><button>Cari</button></form><button type="button" class="garis" id="w-gps">Pakai GPS saya</button><div id="w-hasil"></div></div></section>
  <section class="kartu ringkas"><h2>Waktu shalat</h2><div id="w-shalat">Memuat...</div></section>
  <section class="kartu ringkas"><h2>Cuaca hari ini</h2><div id="w-cuaca">Memuat...</div></section>`;

function pasangWidget() {
  if (!$("#w-ubah")) return;
  $("#w-ubah").onclick = () => ($("#w-form").hidden = !$("#w-form").hidden);
  $("#w-gps").onclick = () => {
    if (!navigator.geolocation) return toast("GPS tidak didukung di perangkat ini");
    navigator.geolocation.getCurrentPosition(
      (p) => { $("#w-form").hidden = true; gantiLokasi({ nama: "Lokasi saya", lat: p.coords.latitude, lon: p.coords.longitude }); },
      () => toast("Izin lokasi ditolak. Cari nama kota saja."), { timeout: 10000 });
  };
  $("#w-cari").onsubmit = async (e) => {
    e.preventDefault();
    const hasil = $("#w-hasil");
    hasil.textContent = "Mencari...";
    try {
      const d = await json(`https://geocoding-api.open-meteo.com/v1/search?count=5&language=id&name=${encodeURIComponent(e.target.elements.q.value.trim())}`);
      if (!d.results) return (hasil.textContent = "Tidak ditemukan. Coba nama kota lain.");
      hasil.innerHTML = d.results.map((r, i) => `<button type="button" class="garis" data-kota="${i}">${esc([r.name, r.admin1, r.country_code].filter(Boolean).join(", "))}</button>`).join("");
      hasil.querySelectorAll("[data-kota]").forEach((b) => (b.onclick = () => {
        const r = d.results[b.dataset.kota];
        $("#w-form").hidden = true;
        hasil.innerHTML = "";
        gantiLokasi({ nama: r.name, lat: r.latitude, lon: r.longitude });
      }));
    } catch (err) { hasil.textContent = "Pencarian gagal. Coba lagi."; }
  };
  muatLokasi();
}

const berandaSebelumWidget = beranda;
beranda = async (asli, admin) => {
  const h = await berandaSebelumWidget(asli, admin);
  return { html: h.html.replace("</section>", "</section>" + widget()), pasang() { h.pasang?.(); pasangWidget(); } };
};

/* ---------- CHECKER ---------- */
let timerPing;
const stopPing = () => { clearTimeout(timerPing); timerPing = null; };
window.addEventListener("hashchange", stopPing);

async function ukur(url) {
  const t = performance.now();
  await fetch(url, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(8000) });
  return Math.round(performance.now() - t);
}

function alatPing(wadah) {
  wadah.innerHTML = `<div class="kartu"><h2>Cek ping</h2><span class="angka" id="p-kini">-- ms</span><p class="kecil" id="p-info">Waktu respons dari perangkatmu ke server Cloudflare.</p>
    <div class="grafik" id="p-grafik"></div><button type="button" id="p-mulai">Mulai</button>
    <h2>Kecepatan unduh</h2><span class="angka" id="p-mbps">-- Mbps</span><button type="button" id="p-unduh">Tes unduh (5 MB)</button></div>`;
  let riwayat = [];
  const putaran = async () => {
    const id = timerPing;
    let ms = null;
    try { ms = await ukur("https://www.cloudflare.com/cdn-cgi/trace?" + Date.now()); } catch (e) {}
    if (timerPing !== id || !$("#p-kini")) return;
    $("#p-kini").textContent = ms === null ? "Terputus" : ms + " ms";
    if (ms !== null) {
      riwayat = [...riwayat, ms].slice(-30);
      const maks = Math.max(...riwayat), rata = Math.round(riwayat.reduce((a, b) => a + b) / riwayat.length);
      $("#p-info").textContent = `Rata-rata ${rata} ms · Min ${Math.min(...riwayat)} · Maks ${maks} · ${rata < 100 ? "Bagus" : rata < 250 ? "Sedang" : "Lambat"}`;
      $("#p-grafik").innerHTML = riwayat.map((v) => `<i style="height:${Math.max(6, (v / maks) * 100)}%"></i>`).join("");
    }
    timerPing = setTimeout(putaran, 1000);
  };
  $("#p-mulai").onclick = (e) => {
    if (timerPing) { stopPing(); e.target.textContent = "Mulai"; return; }
    riwayat = [];
    e.target.textContent = "Berhenti";
    timerPing = setTimeout(putaran, 0);
  };
  $("#p-unduh").onclick = async (e) => {
    const b = e.target, hasil = $("#p-mbps");
    b.disabled = true; hasil.textContent = "Mengukur...";
    try {
      const t = performance.now();
      const r = await fetch("https://speed.cloudflare.com/__down?bytes=5000000", { cache: "no-store", signal: AbortSignal.timeout(60000) });
      const ukuran = (await r.arrayBuffer()).byteLength;
      if (!r.ok || !ukuran) throw 0;
      hasil.textContent = ((ukuran * 8) / ((performance.now() - t) / 1000) / 1e6).toFixed(1) + " Mbps";
    } catch (err) { hasil.textContent = "Tes gagal"; }
    b.disabled = false;
  };
}

function alatWeb(wadah) {
  wadah.innerHTML = `<form id="c-web" class="kartu"><h2>Cek website</h2><label>Alamat website<input name="u" placeholder="https://domainmu.com" required autocapitalize="none"></label><button>Cek sekarang</button><div id="c-hasil" aria-live="polite"></div></form>`;
  $("#c-web").onsubmit = async (e) => {
    e.preventDefault();
    const hasil = $("#c-hasil"), tombol = e.target.querySelector("button");
    let host;
    try {
      let u = e.target.elements.u.value.trim();
      if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      host = new URL(u).hostname;
      if (!host.includes(".")) throw 0;
    } catch (err) { return toast("Alamat tidak valid. Contoh: https://domainmu.com"); }
    tombol.disabled = true;
    hasil.innerHTML = `<div class="sk"></div>`;
    const bagian = host.split(".");
    const utama = bagian.slice(/\.(co|my|web|biz|or|ac|sch|go)\.[a-z]{2}$/.test(host) ? -3 : -2).join(".");
    const [dns, rdap, ms] = await Promise.allSettled([
      json(`https://dns.google/resolve?type=A&name=${encodeURIComponent(host)}`),
      json(`https://rdap.org/domain/${encodeURIComponent(utama)}`),
      ukur(`https://${host}/?cek=${Date.now()}`),
    ]);
    const ip = dns.value?.Answer?.filter((a) => a.type === 1).map((a) => a.data) || [];
    const habis = rdap.value?.events?.find((x) => x.eventAction === "expiration")?.eventDate;
    const domain = dns.status === "rejected" ? "Tidak bisa dicek"
      : habis && new Date(habis) < new Date() ? "Kedaluwarsa"
      : ip.length ? "Aktif" : "Tidak aktif / tidak ditemukan";
    const hosting = ms.status === "fulfilled" ? `Merespons (${ms.value} ms)` : "Tidak merespons";
    const baris = (a, b) => `<li><span>${a}</span><b>${esc(b)}</b></li>`;
    hasil.innerHTML = `<ul class="jadwal">${baris("Domain", domain)}${baris("Hosting", hosting)}${baris("IP", ip[0] || "-")}${baris("Berlaku sampai", habis ? new Date(habis).toLocaleDateString("id-ID", { dateStyle: "medium" }) : "Tidak tersedia")}</ul>
      <p class="kecil">${esc(host)}. "Merespons" artinya server menjawab; browser tidak bisa membaca kode error seperti 404 atau 500.</p>`;
    tombol.disabled = false;
  };
}

function alatPasangan(wadah) {
  wadah.innerHTML = `<form id="c-jodoh" class="kartu"><h2>Cek pasangan</h2><label>Nama 1 (cowo)<input name="a" maxlength="40" required></label><label>Nama 2 (cewe)<input name="b" maxlength="40" required></label><button>Lihat</button><div id="c-hasil" class="jodoh" aria-live="polite"></div><p class="kecil">Cuma buat seru-seruan ya, bukan ramalan.</p></form>`;
  $("#c-jodoh").onsubmit = (e) => {
    e.preventDefault();
    const f = e.target.elements, hasil = $("#c-hasil"), tombol = e.target.querySelector("button");
    const a = f.a.value.trim(), b = f.b.value.trim();
    if (!a || !b) return toast("Isi kedua nama dulu");
    tombol.disabled = true;
    hasil.innerHTML = `<div class="hati">${ikon("hati")}</div><p>Sedang menghitung...</p>`;
    setTimeout(() => {
      // Nama yang sama selalu menghasilkan angka yang sama
      let h = 7;
      for (const c of (a + "&" + b).toLowerCase()) h = (h * 31 + c.codePointAt(0)) >>> 0;
      const n = 35 + (h % 66);
      hasil.innerHTML = `<p>${esc(a)} ${ikon("hati")} ${esc(b)}</p><span class="persen">${n}%</span><div class="meter"><i style="--n:${n}%"></i></div><p>${n >= 80 ? "Cocok banget, gas terus!" : n >= 60 ? "Lumayan cocok, tinggal saling ngerti." : "Masih perlu banyak PDKT nih."}</p>`;
      tombol.disabled = false;
    }, 2200);
  };
}

async function halamanChecker() {
  const alat = [["sinyal", "Cek ping", alatPing], ["globe", "Cek website", alatWeb], ["hati", "Cek pasangan", alatPasangan]];
  return {
    html: `<h1>Checker</h1><div class="pilih">${alat.map(([ik, n], i) => `<button type="button" data-alat="${i}"><span>${ikon(ik)}</span>${n}</button>`).join("")}</div><div id="alat"><p class="kecil">Pilih salah satu di atas.</p></div>`,
    pasang() {
      stopPing();
      document.querySelectorAll("[data-alat]").forEach((b) => (b.onclick = () => {
        stopPing();
        document.querySelectorAll("[data-alat]").forEach((x) => x.classList.toggle("nyala", x === b));
        alat[b.dataset.alat][2]($("#alat"));
      }));
    },
  };
}

P.checker = "M9 12l2 2 4-4M12 3l8 3v6c0 5-3.5 8-8 9-4.500-1-8-4-8-9V6z";
const menuSebelumChecker = pasangMenu;
pasangMenu = (admin) => {
  if ($(".bawah")) return;
  menuSebelumChecker(admin);
  $("#lembar").insertAdjacentHTML("beforeend", I("", "checker", "Checker"));
  $("aside nav #logout").insertAdjacentHTML("beforebegin", I("", "checker", "Checker"));
  hiasMenu();
};
const jalankanSebelumChecker = jalankan;
jalankan = (halaman) => {
  halaman.checker = halamanChecker;
  if (!halaman.pengaturan) sambutan();
  return jalankanSebelumChecker(halaman);
};

Object.assign(P, {
  lokasi: "M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 8a2 2 0 100 4 2 2 0 000-4z",
  segar: "M20 11a8 8 0 10-2 6M20 4v7h-7", qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z",
  putar: "M7 4l13 8-13 8z", ulang: "M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3",
  tutup: "M6 6l12 12M18 6L6 18", kembali: "M19 12H5M11 6l-6 6 6 6", hapus: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  mata: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z",
  hati: "M12 20S3 14.500 3 8.500A4.500 4.500 0 0112 6a4.500 4.500 0 019 2.500C21 14.500 12 20 12 20z",
  sinyal: "M4 20v-4M9 20v-8M14 20V8M19 20V4", globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  cerah: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  cerahawan: "M8 3v2M3 8h2M4.500 4.500L6 6M8 11a4 4 0 117-4M8 20a4 4 0 010-8 5 5 0 019.500 1A3.500 3.500 0 0117 20z",
  awan: "M7 19a5 5 0 010-10 6 6 0 0111.500 2A4 4 0 0117 19z", kabut: "M4 8h16M3 12h18M5 16h14",
  hujan: "M7 15a4 4 0 010-8 6 6 0 0111 1 3.500 3.500 0 01-1 7zM8 18l-1 3M13 18l-1 3M18 18l-1 3",
  salju: "M12 3v18M4 7.500l16 9M20 7.500l-16 9", petir: "M7 15a4 4 0 010-8 6 6 0 0111 1 3.500 3.500 0 01-1 7M13 12l-3 5h4l-3 5",
});

/* ---------- DATA ADMIN & SAMBUTAN (tabel konten) ---------- */
// Data pribadi sengaja kosong di kode; baris kosong tidak ditampilkan
const BAWAAN = {
  admin: { foto: "https://cdn.zass.in/RwYLelF352.jpg", nama: "M. Nizar Ali", lahir: "", sd: "", smp: "", kelas: "", mapel: "Fiqih, TIK, PJOK", alamat: "" },
  sambutan: {
    satu: "Di website ini kamu bisa jual beli produk digital.\nAda juga fitur yang membantu kehidupan sehari-hari, seperti cuaca, waktu shalat, dan checker.",
    dua: "Admin Nizar hanya online pada:\n\nTanggal 21 Desember - 30 Desember\nPuasa ke-20 hingga 4 hari setelah Hari Raya Idul Fitri\n9 hari sebelum Juli hingga 5 Juli\n\nDi luar jadwal itu admin berada di pondok.",
  },
};
const LABEL = { foto: "Link foto", nama: "Nama lengkap", lahir: "Lahir", sd: "Sekolah dasar", smp: "Sekolah menengah pertama", kelas: "Kelas", mapel: "Mapel paling disukai", alamat: "Alamat pondok", satu: "Teks langkah 1", dua: "Teks langkah 2" };

async function konten(kunci) {
  try {
    const { data } = await db.from("konten").select("isi").eq("kunci", kunci).maybeSingle();
    return { ...BAWAAN[kunci], ...data?.isi };
  } catch (e) { return { ...BAWAAN[kunci] }; }
}

const formKonten = (kunci, judul, isi) => `<form class="kartu" data-konten="${kunci}"><h2>${judul}</h2>${Object.keys(BAWAAN[kunci]).map((k) =>
  `<label>${LABEL[k]}${["satu", "dua", "alamat"].includes(k) ? `<textarea name="${k}" rows="5">${esc(isi[k])}</textarea>` : `<input name="${k}" value="${esc(isi[k])}">`}</label>`).join("")}<button>Simpan</button></form>`;

async function halamanInfo(admin) {
  const [a, s] = await Promise.all([konten("admin"), admin ? konten("sambutan") : null]);
  return {
    html: `<h1>Data admin</h1><article class="kartu biodata">${aman(a.foto) ? `<img src="${aman(a.foto)}" alt="Foto admin">` : ""}<dl>${Object.keys(BAWAAN.admin)
      .filter((k) => k !== "foto" && a[k]).map((k) => `<dt>${LABEL[k]}</dt><dd>${esc(a[k])}</dd>`).join("")}</dl></article>
      <a class="tombol" target="_blank" rel="noopener" href="${wa("Halo admin")}">Chat WhatsApp</a>
      ${admin ? formKonten("admin", "Ubah data admin (terlihat semua orang)", a) + formKonten("sambutan", "Ubah halaman sambutan", s) : ""}`,
    pasang() {
      document.querySelectorAll("[data-konten]").forEach((f) => (f.onsubmit = async (e) => {
        e.preventDefault();
        await ambil(db.from("konten").upsert({ kunci: f.dataset.konten, isi: Object.fromEntries(new FormData(f)) }));
        toast("Disimpan");
      }));
    },
  };
}

async function sambutan() {
  if (sessionStorage.getItem("nizar-intro")) return;
  document.body.insertAdjacentHTML("beforeend", `<div id="intro"><div class="kartu"><p class="kecil" id="in-no"></p><h2 id="in-judul"></h2><p id="in-teks">Memuat...</p><button type="button" id="in-lanjut" disabled></button></div></div>`);
  const isi = await konten("sambutan");
  let n = 0;
  const tampil = () => {
    $("#in-no").textContent = `Langkah ${n + 1} dari 2`;
    $("#in-judul").textContent = n ? "Jadwal online admin" : "Selamat datang";
    $("#in-teks").textContent = n ? isi.dua : isi.satu;
    $("#in-lanjut").textContent = n ? "Masuk ke beranda" : "Lanjut";
    $("#in-lanjut").disabled = false;
  };
  $("#in-lanjut").onclick = () => {
    if (!n) { n = 1; return tampil(); }
    sessionStorage.setItem("nizar-intro", "1");
    $("#intro").remove();
  };
  tampil();
}
