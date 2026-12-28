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

const kodeCuaca = (k) => k === 0 ? ["☀️", "Cerah"] : k <= 2 ? ["🌤️", "Cerah berawan"] : k === 3 ? ["☁️", "Berawan"]
  : k <= 48 ? ["🌫️", "Berkabut"] : k <= 57 ? ["🌦️", "Gerimis"] : k <= 67 ? ["🌧️", "Hujan"] : k <= 77 ? ["❄️", "Salju"]
  : k <= 82 ? ["🌧️", "Hujan lebat"] : ["⛈️", "Badai petir"];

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
      $("#w-cuaca").innerHTML = `<div class="c-utama"><span class="c-ikon">${ik}</span><span class="angka">${Math.round(c.temperature_2m)}°C</span></div>
        <p>${ket}, terasa ${Math.round(c.apparent_temperature)}°C</p>
        <p class="kecil">Min ${Math.round(h.temperature_2m_min[0])}° · Maks ${Math.round(h.temperature_2m_max[0])}° · Hujan ${h.precipitation_probability_max[0] ?? 0}%<br>Lembap ${c.relative_humidity_2m}% · Angin ${Math.round(c.wind_speed_10m)} km/j</p>`;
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
  el.innerHTML = `<p class="kecil">Jam ${n.hour}:${n.minute}:${n.second}</p><p>Menuju ${SHALAT[i][1]}</p><span class="angka">${hitung}</span>
    <ul class="jadwal">${SHALAT.map(([k, nama], j) => `<li class="${j === i ? "berikut" : ""}"><span>${nama}</span><b>${s.t[k].slice(0, 5)}</b></li>`).join("")}</ul>`;
}
setInterval(detikShalat, 1000);
setInterval(muatLokasi, 600000);

function gantiLokasi(baru) {
  lokasi = baru;
  localStorage.setItem(LOKASI_KUNCI, JSON.stringify(baru));
  $("#w-cuaca").textContent = $("#w-shalat").textContent = "Memuat...";
  muatLokasi();
}

const WIDGET = `<section class="kartu w-lokasi"><div class="baris"><span>📍 <b id="w-nama"></b></span><button type="button" class="garis" id="w-ubah">Set lokasi</button></div>
  <div id="w-form" hidden><form id="w-cari"><input name="q" placeholder="Nama kota atau kecamatan" required aria-label="Nama kota"><button>Cari</button></form><button type="button" class="garis" id="w-gps">Pakai GPS saya</button><div id="w-hasil"></div></div></section>
  <div class="dua"><section class="kartu"><h2>Cuaca hari ini</h2><div id="w-cuaca">Memuat...</div></section><section class="kartu"><h2>Waktu shalat</h2><div id="w-shalat">Memuat...</div></section></div>`;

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
  return { html: h.html.replace("</section>", "</section>" + WIDGET), pasang() { h.pasang?.(); pasangWidget(); } };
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
    const domain = dns.status === "rejected" ? "❔ Tidak bisa dicek"
      : habis && new Date(habis) < new Date() ? "❌ Kedaluwarsa"
      : ip.length ? "✅ Aktif" : "❌ Tidak aktif / tidak ditemukan";
    const hosting = ms.status === "fulfilled" ? `✅ Merespons (${ms.value} ms)` : "❌ Tidak merespons";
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
    hasil.innerHTML = `<div class="hati">💗</div><p>Sedang menghitung...</p>`;
    setTimeout(() => {
      // Nama yang sama selalu menghasilkan angka yang sama
      let h = 7;
      for (const c of (a + "&" + b).toLowerCase()) h = (h * 31 + c.codePointAt(0)) >>> 0;
      const n = 35 + (h % 66);
      hasil.innerHTML = `<p>${esc(a)} ❤ ${esc(b)}</p><span class="persen">${n}%</span><div class="meter"><i style="--n:${n}%"></i></div><p>${n >= 80 ? "Cocok banget, gas terus!" : n >= 60 ? "Lumayan cocok, tinggal saling ngerti." : "Masih perlu banyak PDKT nih."}</p>`;
      tombol.disabled = false;
    }, 2200);
  };
}

async function halamanChecker() {
  const alat = [["📶", "Cek ping", alatPing], ["🌐", "Cek website", alatWeb], ["💞", "Cek pasangan", alatPasangan]];
  return {
    html: `<h1>Checker</h1><div class="pilih">${alat.map(([ik, n], i) => `<button type="button" data-alat="${i}"><span>${ik}</span>${n}</button>`).join("")}</div><div id="alat"><p class="kecil">Pilih salah satu di atas.</p></div>`,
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
  $("#lembar").insertAdjacentHTML("beforeend", I("✔", "checker", "Checker"));
  $("aside nav #logout").insertAdjacentHTML("beforebegin", I("✔", "checker", "Checker"));
  hiasMenu();
};
const jalankanSebelumChecker = jalankan;
jalankan = (halaman) => {
  halaman.checker = halamanChecker;
  return jalankanSebelumChecker(halaman);
};
