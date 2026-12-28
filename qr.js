// Pembuat QR dari link, foto, atau video
async function halamanQr() {
  return {
    html: `<h1>Buat QR</h1><form id="fq" class="kartu">
      <label>Link (TikTok, YouTube, Instagram, dll)<input name="link" type="url" placeholder="https://..."></label>
      <label>atau foto / video (maks 20 MB)<input name="file" type="file" accept="image/*,video/*"></label>
      <label>Warna QR<input name="warna" type="color" value="#14532d"></label>
      <label>Warna latar<input name="latar" type="color" value="#ffffff"></label>
      <button>Buat QR</button></form><div id="hasil"></div>`,
    pasang() {
      $("#fq").onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target.elements,
          tombol = e.target.querySelector("button");
        const file = f.file.files[0];
        if (!file && !f.link.value) return toast("Isi link atau pilih file");
        if (file && file.size > 20 * 1024 * 1024) return toast("File lebih dari 20 MB");
        tombol.disabled = true;
        try {
          const text = file ? await unggah("qr", file) : f.link.value;
          const sementara = document.createElement("div");
          new QRCode(sementara, {
            text,
            width: 512,
            height: 512,
            colorDark: f.warna.value,
            colorLight: f.latar.value,
          });
          const c = document.createElement("canvas");
          c.width = c.height = 576;
          const g = c.getContext("2d");
          g.fillStyle = f.latar.value;
          g.fillRect(0, 0, 576, 576);
          g.drawImage(sementara.querySelector("canvas"), 32, 32);
          const url = c.toDataURL("image/png");
          $("#hasil").innerHTML =
            `<div class="kartu"><img class="qr" src="${url}" alt="QR"><a class="tombol" download="qr.png" href="${url}">Download PNG</a></div>`;
        } catch (err) {
          toast(err.message);
        }
        tombol.disabled = false;
      };
    },
  };
}
