async function render() {
  let nama = location.hash.slice(1) || "home";

  if (!halaman[nama]) nama = "home";

  if (isGuest()) {
    const terlarang = [
      "generator",
      "downloader",
      "backsound",
      "keranjang",
      "pesanan",
      "akun",
      "bantuan",
      "qr"
    ];

    if (terlarang.includes(nama)) {
      popupGuest("menggunakan fitur tersebut");
      location.hash = "#home";
      nama = "home";
    }
  }

  const no = ++urutan;

  document.querySelectorAll("nav a").forEach(a => {
    a.classList.toggle("aktif", a.hash === "#" + nama);
  });

  $("#isi").innerHTML = skeleton;

  try {
    const hasil = await Promise.race([
      halaman[nama](),
      new Promise((_, reject) =>
        setTimeout(() => reject(
          new Error("Waktu pemuatan halaman habis")
        ), 12000)
      )
    ]);

    if (no !== urutan) return;

    $("#isi").innerHTML = hasil.html;
    hasil.pasang?.();

  } catch (error) {
    console.error("RYZENX ERROR:", error);

    if (no !== urutan) return;

    $("#isi").innerHTML = `
      <div class="kartu">
        <h2>Gagal memuat halaman</h2>
        <p>${esc(error.message || "Terjadi kesalahan.")}</p>
        <button onclick="location.reload()">Muat ulang</button>
      </div>
    `;
  }
}
