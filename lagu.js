// BackSound: daftar lagu, upload, request, dan pemutar
const MAKS_LAGU = 2 * 1024 * 1024 * 1024;

// Upload ke cdn.zass.in dengan persentase progres
function unggahCdn(file, progres) {
  return new Promise((ok, gagal) => {
    if (file.size > MAKS_LAGU) return gagal(new Error("Ukuran maksimal 2 GB."));
    const data = new FormData();
    data.append("file", file);
    const x = new XMLHttpRequest();
    x.open("POST", CONFIG.cdnUpload);
    x.upload.onprogress = (e) =>
      e.lengthComputable && progres?.(Math.round((e.loaded / e.total) * 100));
    x.onload = () => {
      try {
        const j = JSON.parse(x.responseText);
        j.success && j.url ? ok(j.url) : gagal(new Error(j.error || "Upload gagal."));
      } catch {
        gagal(new Error("Upload gagal."));
      }
    };
    x.onerror = () => gagal(new Error("Koneksi upload terputus."));
    x.send(data);
  });
}

// Pemutar ditaruh di luar #isi supaya lagu tetap jalan saat pindah halaman
function pemutar() {
  if ($("#pemutar")) return $("#pemutar");
  document.body.insertAdjacentHTML("beforeend", `<div id="pemutar" hidden>
    <img id="pm-thumb" alt=""><div class="pm-isi"><b id="pm-judul"></b><audio id="pm-audio" controls></audio></div>
    <button type="button" id="pm-ulang" class="garis" aria-pressed="false">${ikon("ulang")} Ulangi</button>
    <button type="button" id="pm-tutup" class="garis" aria-label="Tutup">${ikon("tutup")}</button></div>`);
  $("#pm-ulang").onclick = () => {
    const a = $("#pm-audio");
    a.loop = !a.loop;
    $("#pm-ulang").classList.toggle("nyala", a.loop);
    $("#pm-ulang").setAttribute("aria-pressed", a.loop);
  };
  $("#pm-tutup").onclick = () => {
    $("#pm-audio").pause();
    $("#pemutar").hidden = true;
  };
  return $("#pemutar");
}

function putar(lagu) {
  pemutar().hidden = false;
  $("#pm-thumb").src = lagu.thumbnail || CONFIG.logo;
  $("#pm-judul").textContent = lagu.judul;
  const a = $("#pm-audio");
  a.src = lagu.url;
  a.play().catch(() => toast("Tekan tombol play untuk memutar."));
}

let saluranLagu;

async function halamanBacksound() {
  const saya = await profilSaya();
  const admin = saya.role === "admin";
  let daftar = [];

  const form = `<form id="fl" class="kartu">
    <h2 id="fl-kepala">Tambah lagu</h2>
    <input type="hidden" name="id">
    <label>Judul lagu<input name="judul" maxlength="120" required></label>
    <label>File lagu (maks 2 GB)<input name="file" type="file" accept="audio/*,video/mp4"></label>
    <label>atau link lagu (https)<input name="url" type="url" placeholder="https://..."></label>
    <label>Thumbnail (opsional)<input name="gambar" type="file" accept="image/*"></label>
    <label>atau link thumbnail<input name="thumbnail" type="url" placeholder="https://..."></label>
    ${admin
      ? `<button type="submit" value="publik">Simpan untuk semua orang</button>`
      : `<button type="submit" value="pribadi">Upload untuk diri sendiri</button>
         <button type="submit" value="request" class="garis">Request lagu untuk semua orang</button>`}
    <button type="button" id="fl-batal" class="garis" hidden>Batal ubah</button>
    <p id="fl-status" class="kecil" aria-live="polite"></p>
  </form>`;

  const kartu = (l) => `<article class="kartu lagu">
    <img src="${aman(l.thumbnail) || CONFIG.logo}" alt="">
    <div><b>${esc(l.judul)}</b><p class="kecil">${esc(l.pengunggah)}${l.status === "request" ? " · menunggu persetujuan" : l.status === "pribadi" ? " · hanya kamu" : ""}</p></div>
    <div class="lagu-aksi">
      <button type="button" data-putar="${l.id}">${ikon("putar")} Putar</button>
      ${admin && l.status === "request" ? `<button type="button" data-setuju="${l.id}">Setujui</button>` : ""}
      ${admin || (l.user_id === saya.id && l.status !== "publik")
        ? `<button type="button" class="garis" data-ubah="${l.id}">Ubah</button><button type="button" class="bahaya" data-buang="${l.id}">Hapus</button>` : ""}
    </div></article>`;

  async function muat() {
    if (!$("#lagu-daftar")) return;
    const { data, error } = await db.from("lagu").select("*").order("created_at", { ascending: false });
    if (!$("#lagu-daftar")) return;
    if (error) {
      $("#lagu-daftar").innerHTML = `<p class="kartu">Gagal memuat lagu: ${esc(error.message)}</p>`;
      return;
    }
    daftar = data;
    const bagian = (judul, isi) =>
      `<h2>${judul}</h2>${isi.map(kartu).join("") || `<p class="kecil">Belum ada lagu.</p>`}`;
    $("#lagu-daftar").innerHTML =
      bagian("Lagu untuk semua", data.filter((l) => l.status === "publik")) +
      (admin
        ? bagian("Request member", data.filter((l) => l.status === "request"))
        : bagian("Lagu saya", data.filter((l) => l.user_id === saya.id && l.status !== "publik")));

    const cari = (id) => daftar.find((l) => String(l.id) === id);
    const tombol = (atribut, aksi) =>
      document.querySelectorAll(`[${atribut}]`).forEach(
        (b) => (b.onclick = () => aksi(cari(b.getAttribute(atribut)))),
      );
    tombol("data-putar", putar);
    tombol("data-setuju", async (l) => {
      await ambil(db.from("lagu").update({ status: "publik" }).eq("id", l.id));
      muat();
    });
    tombol("data-buang", async (l) => {
      if (!confirm(`Hapus lagu "${l.judul}"?`)) return;
      await ambil(db.from("lagu").delete().eq("id", l.id));
      muat();
    });
    tombol("data-ubah", (l) => {
      const f = $("#fl");
      ["id", "judul", "url", "thumbnail"].forEach((k) => (f.elements[k].value = l[k] ?? ""));
      $("#fl-kepala").textContent = "Ubah lagu";
      $("#fl-batal").hidden = false;
      f.scrollIntoView({ behavior: "smooth" });
    });
  }

  return {
    html: `<h1>BackSound</h1>${form}<div id="lagu-daftar"><div class="sk"></div></div>`,
    pasang() {
      pemutar();
      const f = $("#fl");
      const bersih = () => {
        f.reset();
        f.elements.id.value = "";
        $("#fl-kepala").textContent = "Tambah lagu";
        $("#fl-batal").hidden = true;
      };
      $("#fl-batal").onclick = bersih;

      f.onsubmit = async (e) => {
        e.preventDefault();
        const d = f.elements, status = $("#fl-status");
        const tujuan = e.submitter?.value || (admin ? "publik" : "pribadi");
        const file = d.file.files[0], gambar = d.gambar.files[0];
        if (!file && !d.url.value) return toast("Pilih file lagu atau isi link lagu.");
        const semua = f.querySelectorAll("button");
        semua.forEach((b) => (b.disabled = true));
        try {
          const url = file
            ? await unggahCdn(file, (p) => (status.textContent = `Mengunggah lagu ${p}%`))
            : d.url.value;
          const thumbnail = gambar
            ? await unggahCdn(gambar, (p) => (status.textContent = `Mengunggah thumbnail ${p}%`))
            : d.thumbnail.value || null;
          const baris = { judul: d.judul.value.trim(), url, thumbnail };
          const lama = daftar.find((l) => String(l.id) === d.id.value);
          if (lama) {
            baris.status = admin ? lama.status : tujuan;
            await ambil(db.from("lagu").update(baris).eq("id", lama.id));
          } else {
            await ambil(db.from("lagu").insert({ ...baris, status: tujuan, pengunggah: saya.username }));
          }
          toast(tujuan === "request" ? "Request terkirim ke admin." : "Lagu disimpan.");
          status.textContent = "";
          bersih();
          muat();
        } catch (err) {
          status.textContent = err.message;
        } finally {
          semua.forEach((b) => (b.disabled = false));
        }
      };

      saluranLagu ||= db
        .channel("lagu")
        .on("postgres_changes", { event: "*", schema: "public", table: "lagu" }, () => muat())
        .subscribe();
      muat();
    },
  };
}
