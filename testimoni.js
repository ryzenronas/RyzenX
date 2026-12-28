// Unggah file ke Supabase Storage, hasilnya link publik
async function unggah(bucket, file) {
  const {
    data: { user },
  } = await db.auth.getUser();
  const path = `${user.id}/${Date.now()}.${file.name.split(".").pop().toLowerCase()}`;
  await ambil(db.storage.from(bucket).upload(path, file));
  return db.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

async function halamanTestimoni(admin) {
  const data = await ambil(
    db.from("testimonials").select("*").order("tanggal", { ascending: false }),
  );
  const tanggal = (d) =>
    d
      .split("-")
      .reverse()
      .map((x) => x.slice(-2))
      .join("/");
  const form = admin
    ? `<form id="ft" class="kartu">
    <label>Jenis testimoni<input name="jenis" placeholder="NOKOS INDO" required></label>
    <label>Harga (Rp)<input name="harga" type="number" min="0" placeholder="5084" required></label>
    <label>Tanggal trx<input name="tanggal" type="date" required></label>
    <label>Link foto<input name="link" type="url" placeholder="https://..."></label>
    <label>atau upload JPG/PNG<input name="file" type="file" accept="image/jpeg,image/png"></label>
    <button>Tambah testimoni</button></form>`
    : "";
  const kartu = data
    .map(
      (t) => `<article class="kartu"><img src="${aman(t.foto)}" alt="Bukti transaksi">
    <h2>${esc(t.jenis)}</h2><p class="harga">${rp(t.harga)}</p><p class="kecil">${tanggal(t.tanggal)}</p></article>`,
    )
    .join("");
  return {
    html: `<h1>Testimoni</h1>${form}<div class="grid">${kartu || "Belum ada testimoni."}</div>`,
    pasang() {
      if (!admin) return;
      $("#ft").onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target.elements,
          tombol = e.target.querySelector("button");
        const file = f.file.files[0];
        if (!file && !f.link.value) return toast("Isi link foto atau pilih file");
        tombol.disabled = true;
        try {
          const foto = file ? await unggah("testimoni", file) : f.link.value;
          await ambil(
            db
              .from("testimonials")
              .insert({
                jenis: f.jenis.value,
                harga: Number(f.harga.value),
                tanggal: f.tanggal.value,
                foto,
              }),
          );
          toast("Testimoni ditambahkan");
          e.target.innerHTML = "";
          location.reload();
        } catch (err) {
          tombol.disabled = false;
        }
      };
    },
  };
}
