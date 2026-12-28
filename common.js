const $ = (s) => document.querySelector(s);
const db = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);
const rp = (n) => "Rp" + Number(n).toLocaleString("id-ID");
const esc = (t) =>
  String(t ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const aman = (u) => (/^https:\/\//i.test(u || "") ? esc(u) : "");
const tgl = (d) => new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
const wa = (teks) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(teks)}`;

document.querySelectorAll(".nama-toko").forEach((e) => (e.textContent = CONFIG.namaToko));

const mulai = Date.now();
function tutupLoader() {
  setTimeout(() => $("#loader").classList.add("selesai"), Math.max(0, 1800 - (Date.now() - mulai)));
}

$("#loader").innerHTML =
  `<div class="wadah"><div class="air"></div><img src="${CONFIG.logo}" alt=""></div><p>${esc(CONFIG.namaToko)}</p>`;

// Ganti logo bawaan dengan logo toko
document.querySelectorAll("svg.logo").forEach((s) => {
  const img = new Image();
  img.src = CONFIG.logo;
  img.alt = CONFIG.namaToko;
  img.className = "logo";
  s.replaceWith(img);
});
const banner = () => `<img class="banner" src="${CONFIG.banner}" alt="Banner ${esc(CONFIG.namaToko)}">`;

let waktuToast;
function toast(teks) {
  const t = $("#toast");
  t.textContent = teks;
  t.hidden = false;
  clearTimeout(waktuToast);
  waktuToast = setTimeout(() => (t.hidden = true), 4000);
}

// Ambil data, tampilkan pesan bila gagal
async function ambil(query) {
  const { data, error } = await query;
  if (error) {
    toast(error.message);
    throw error;
  }
  return data;
}

async function profilSaya() {
  const {
    data: { session },
  } = await db.auth.getSession();
  if (!session) return null;
  const { data } = await db.from("profiles").select("*").eq("id", session.user.id).single();
  return data;
}

async function wajibLogin(peran) {
  const p = await profilSaya();
  if (!p) {
    location.replace("login.html");
    return null;
  }
  if (p.role !== peran) {
    location.replace(p.role === "admin" ? "admin.html" : "app.html");
    return null;
  }
  $("#keluar").onclick = async () => {
    await db.auth.signOut();
    location.replace("login.html");
  };
  return p;
}

const skeleton = `<div class="sk judul"></div><div class="grid">${'<div class="sk"></div>'.repeat(4)}</div>`;

// Nomor antrian: pesanan batal tidak dihitung
async function beriNomor(orders) {
  const peta = new Map((await ambil(db.rpc("nomor_antrian"))).map((x) => [x.id, x.nomor]));
  orders.forEach((o) => (o.no = peta.get(String(o.id))));
  return orders;
}

function jalankan(halaman) {
  halaman.testimoni = () => halamanTestimoni(!!halaman.pengaturan);
  halaman.qr = halamanQr;
  let urutan = 0,
    terakhir;
  async function render() {
    const nama = halaman[location.hash.slice(1)] ? location.hash.slice(1) : "home";
    document
      .querySelectorAll("nav a")
      .forEach((a) => a.classList.toggle("aktif", a.hash === "#" + nama));
    const no = ++urutan;
    if (nama !== terakhir) $("#isi").innerHTML = skeleton;
    terakhir = nama;
    const hasil = await halaman[nama]();
    if (no !== urutan) return;
    $("#isi").innerHTML = hasil.html;
    hasil.pasang?.();
  }
  window.addEventListener("hashchange", render);
  // Real-time: muat ulang saat data berubah, kecuali sedang mengisi form
  const segarkan = () => {
    if (!$("#isi form") && !$("#isi input:focus")) render();
  };
  const saluran = db.channel("toko");
  ["products", "orders"].forEach((table) =>
    saluran.on("postgres_changes", { event: "*", schema: "public", table }, segarkan),
  );
  saluran.subscribe();
  render().finally(tutupLoader);
  return render;
}
