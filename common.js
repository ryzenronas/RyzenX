const $ = (s) => document.querySelector(s);
const db = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);

const isGuest = () =>
  sessionStorage.getItem("ryzen_guest") === "true";

const rp = (n) => "Rp" + Number(n || 0).toLocaleString("id-ID");

const esc = (t) =>
  String(t ?? "").replace(
    /[&<>"']/g,
    (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]
  );

const aman = (u) =>
  /^https:\/\//i.test(u || "") ? esc(u) : "";

const tgl = (d) =>
  new Date(d).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });

const wa = (teks) =>
  `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(teks)}`;

document.querySelectorAll(".nama-toko").forEach((e) => {
  e.textContent = CONFIG.namaToko;
});

const mulai = Date.now();

function tutupLoader() {
  const loader = $("#loader");
  if (!loader) return;

  setTimeout(() => {
    loader.classList.add("selesai");
  }, Math.max(0, 1800 - (Date.now() - mulai)));
}

if ($("#loader")) {
  $("#loader").innerHTML = `
    <div class="orbit">
      <img src="${CONFIG.logo}" alt="">
    </div>
    <p>${esc(CONFIG.namaToko)}</p>
    <div class="titik"><i></i><i></i><i></i></div>
  `;
}

document.querySelectorAll("svg.logo").forEach((s) => {
  const img = new Image();
  img.src = CONFIG.logo;
  img.alt = CONFIG.namaToko;
  img.className = "logo";
  s.replaceWith(img);
});

const banner = () =>
  `<img class="banner" src="${CONFIG.banner}" alt="Banner ${esc(CONFIG.namaToko)}">`;

let waktuToast;

function toast(teks) {
  const t = $("#toast");
  if (!t) return;

  t.textContent = teks;
  t.hidden = false;

  clearTimeout(waktuToast);
  waktuToast = setTimeout(() => {
    t.hidden = true;
  }, 4000);
}

async function ambil(query) {
  const { data, error } = await query;

  if (error) {
    toast(error.message);
    throw error;
  }

  return data;
}

/* POPUP GUEST */

function popupGuest(aksi = "menggunakan fitur ini") {
  if ($("#popup-guest")) {
    $("#popup-guest").hidden = false;
    return;
  }

  document.body.insertAdjacentHTML("beforeend", `
    <div id="popup-guest" class="popup-guest">
      <div class="popup-guest-card">
        <div class="bot-avatar">R</div>
        <h2>Ryzen Bot</h2>
        <p>
          Kamu sedang menggunakan akun tamu.
          Untuk ${esc(aksi)}, silakan masuk atau daftar akun terlebih dahulu.
        </p>

        <div class="popup-guest-actions">
          <button id="guest-login">Login</button>
          <button id="guest-register" class="garis">Daftar</button>
        </div>

        <button id="guest-close" class="garis">Nanti saja</button>
      </div>
    </div>
  `);

  $("#guest-login").onclick = () => {
    sessionStorage.removeItem("ryzen_guest");
    location.href = "login.html";
  };

  $("#guest-register").onclick = () => {
    sessionStorage.removeItem("ryzen_guest");
    location.href = "register.html";
  };

  $("#guest-close").onclick = () => {
    $("#popup-guest").remove();
  };
}

/* PANGGIL FUNGSI INI SEBELUM AKSI MEMBER */

function cekAkses(aksi = "menggunakan fitur ini") {
  if (isGuest()) {
    popupGuest(aksi);
    return false;
  }

  return true;
}

async function profilSaya() {
  if (isGuest()) {
    return {
      id: null,
      username: "Tamu",
      role: "guest",
      isGuest: true
    };
  }

  const {
    data: { session }
  } = await db.auth.getSession();

  if (!session) return null;

  const { data, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", session.user.id)
    .single();

  if (error) throw error;
  return data;
}

async function wajibLogin(peran) {
  const p = await profilSaya();

  if (!p) {
    location.replace("login.html");
    return null;
  }

  if (p.isGuest) {
    if (peran === "admin") {
      location.replace("login.html");
      return null;
    }

    return p;
  }

  if (p.role !== peran) {
    location.replace(
      p.role === "admin" ? "admin.html" : "app.html"
    );
    return null;
  }

  $("#keluar").onclick = async () => {
    await db.auth.signOut();
    location.replace("login.html");
  };

  return p;
}

const skeleton = `
  <div class="sk judul"></div>
  <div class="grid">
    ${'<div class="sk"></div>'.repeat(4)}
  </div>
`;

async function beriNomor(orders) {
  const peta = new Map(
    (await ambil(db.rpc("nomor_antrian")))
      .map((x) => [x.id, x.nomor])
  );

  orders.forEach((o) => {
    o.no = peta.get(String(o.id));
  });

  return orders;
}

function statis(html) {
  return async () => ({ html });
}

function jalankan(halaman) {
  halaman.testimoni = () =>
    halamanTestimoni(!!halaman.pengaturan);

  halaman.qr = halamanQr;

  const admin = !!halaman.pengaturan;
  const asli = halaman.home;

  halaman.home = () => beranda(asli, admin);
  halaman.generator = () => halamanGenerator(admin);
  halaman.downloader = halamanDownloader;
  halaman.akun = halamanAkun;
  halaman.upload = halamanUpload;

  halaman.backsound = () =>
    halamanBacksound();

  halaman.info = statis(`
    <h1>Info</h1>
    <div class="kartu">
      <h2>${esc(CONFIG.namaToko)}</h2>
      <p>Top up, produk digital, dan lainnya.</p>
      <a class="tombol" target="_blank" href="${wa("Halo admin")}">
        Chat WhatsApp
      </a>
    </div>
  `);

  pasangMenu(admin);

  let urutan = 0;
  let terakhir;

  async function render() {
    let nama = location.hash.slice(1) || "home";

    if (!halaman[nama]) nama = "home";

    if (isGuest()) {
      const halamanTerlarang = [
        "generator",
        "downloader",
        "backsound",
        "upload",
        "keranjang",
        "pesanan",
        "akun",
        "bantuan",
        "qr"
      ];

      if (halamanTerlarang.includes(nama)) {
        popupGuest("membuka halaman tersebut");
        location.hash = "#home";
        nama = "home";
      }
    }

    document.querySelectorAll("nav a").forEach((a) => {
      a.classList.toggle("aktif", a.hash === "#" + nama);
    });

    const no = ++urutan;

    if (nama !== terakhir) {
      $("#isi").innerHTML = skeleton;
    }

    terakhir = nama;

    try {
      const hasil = await halaman[nama]();

      if (no !== urutan) return;

      $("#isi").innerHTML = hasil.html;
      hasil.pasang?.();
    } catch (err) {
      console.error(err);
      if (no !== urutan) return;
      $("#isi").innerHTML = `<p class="kartu">Halaman gagal dimuat: ${esc(err.message)}</p>`;
    }
  }

  window.addEventListener("hashchange", render);

  const segarkan = () => {
    if (!$("#isi form") && !$("#isi input:focus")) {
      render();
    }
  };

  const saluran = db.channel("toko");

  ["products", "orders"].forEach((table) => {
    saluran.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table
      },
      segarkan
    );
  });

  saluran.subscribe();

  render().finally(tutupLoader);

  return render;
}
