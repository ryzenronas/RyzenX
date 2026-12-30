(async () => {
  if (!(await wajibLogin("admin"))) return;
  const semuaPesanan = async () =>
    beriNomor(
      await ambil(
        db
          .from("orders")
          .select("*, order_items(*), profiles(username)")
          .order("created_at", { ascending: false }),
      ),
    );

  const render = jalankan({
    async home() {
      const [o, p, m] = await Promise.all([
        semuaPesanan(),
        ambil(db.from("products").select("id")),
        ambil(db.from("profiles").select("id").eq("role", "member")),
      ]);
      const data = [
        [
          "Pendapatan lunas",
          rp(o.filter((x) => x.status === "lunas").reduce((t, x) => t + x.total, 0)),
        ],
        ["Menunggu verifikasi", o.filter((x) => x.status === "menunggu").length],
        ["Produk", p.length],
        ["Member", m.length],
      ];
      return {
        html: `<h1>Ringkasan</h1><div class="grid">${data.map(([a, b]) => `<div class="kartu">${a}<span class="angka">${b}</span></div>`).join("")}</div>`,
      };
    },
    async produk() {
      const [p, f] = await Promise.all([
        ambil(db.from("products").select("*").order("created_at", { ascending: false })),
        ambil(db.from("product_files").select("*")),
      ]);
      const kartu = (x) => `<article class="kartu">
        ${aman(x.gambar) ? `<img src="${aman(x.gambar)}" alt="">` : ""}
        <h2>${esc(x.nama)}</h2><p class="kecil">${esc(x.deskripsi)}</p><p class="harga">${rp(x.harga)}</p>
        ${x.aktif ? "" : '<span class="status batal">disembunyikan</span>'}
        <div class="produk-aksi"><button class="garis" data-edit="${x.id}">Ubah</button><button class="bahaya" data-buang="${x.id}">Hapus</button></div></article>`;
      return {
        html: `<h1>Produk digital</h1><button type="button" id="tambah-produk">+ Tambah produk</button>
        <form id="fp" class="kartu" hidden><input type="hidden" name="id">
        <label>Nama<input name="nama" required></label><label>Harga (angka saja)<input name="harga" type="number" min="0" required></label>
        <label>Deskripsi<textarea name="deskripsi"></textarea></label><label>Link gambar (https)<input name="gambar" type="url"></label>
        <label>Link file produk (rahasia, muncul setelah lunas)<input name="url" type="url" required></label>
        <label>Tampilkan di toko<input name="aktif" type="checkbox" checked></label><button>Simpan produk</button><button type="button" id="batal-produk" class="garis">Batal</button></form>
        <input id="cari" placeholder="Cari produk" aria-label="Cari produk"><div class="grid">${p.map(kartu).join("") || "Belum ada produk."}</div>`,
        pasang() {
          const form = $("#fp");
          const buka = (x) => {
            form.reset();
            ["id", "nama", "harga", "deskripsi", "gambar"].forEach((k) => (form.elements[k].value = x?.[k] ?? ""));
            form.elements.url.value = f.find((i) => i.product_id === x?.id)?.url || "";
            form.elements.aktif.checked = x?.aktif ?? true;
            form.hidden = false;
            form.scrollIntoView({ behavior: "smooth" });
          };
          $("#tambah-produk").onclick = () => buka();
          $("#batal-produk").onclick = () => { form.reset(); form.hidden = true; };
          $("#cari").oninput = (e) => document.querySelectorAll("#isi article").forEach(
            (a) => (a.hidden = !a.querySelector("h2").textContent.toLowerCase().includes(e.target.value.toLowerCase())));
          document.querySelectorAll("[data-edit]").forEach(
            (b) => (b.onclick = () => buka(p.find((i) => String(i.id) === b.dataset.edit))));
          document.querySelectorAll("[data-buang]").forEach((b) => (b.onclick = async () => {
            if (!confirm("Hapus produk ini?")) return;
            await ambil(db.from("products").delete().eq("id", b.dataset.buang));
            toast("Produk dihapus");
            render();
          }));
          form.onsubmit = async (e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(form));
            const baris = { nama: d.nama, harga: Number(d.harga), deskripsi: d.deskripsi, gambar: d.gambar, aktif: form.elements.aktif.checked };
            if (d.id) baris.id = d.id;
            const hasil = await ambil(db.from("products").upsert(baris).select().single());
            await ambil(db.from("product_files").upsert({ product_id: hasil.id, url: d.url }));
            toast("Produk disimpan");
            render();
          };
        },
      };
    },
    async pesanan() {
      const o = await semuaPesanan();
      return {
        html:
          `<h1>Pesanan</h1>` +
          (o
            .map(
              (x) => `<div class="kartu">
        <div class="baris"><b>${x.no ? "#" + x.no : "Batal"} ${esc(x.profiles?.username)}</b><span class="status ${x.status}">${x.status}</span></div>
        <p class="kecil">${tgl(x.created_at)}</p><p>${x.order_items.map((i) => esc(i.nama)).join(", ")}</p><p class="harga">${rp(x.total)} (${esc(x.metode)})</p>
        ${x.status === "menunggu" ? `<div class="baris"><button data-id="${x.id}" data-s="lunas">Tandai lunas</button><button class="garis" data-id="${x.id}" data-s="batal">Batalkan</button></div>` : x.status === "batal" ? `<button class="bahaya" data-hapus="${x.id}">Hapus</button>` : ""}</div>`,
            )
            .join("") || "<p>Belum ada pesanan.</p>"),
        pasang() {
          document.querySelectorAll("[data-hapus]").forEach(
            (b) =>
              (b.onclick = async () => {
                if (!confirm("Hapus pesanan batal ini?")) return;
                await ambil(db.rpc("hapus_pesanan", { p_id: b.dataset.hapus }));
                render();
              }),
          );
          document.querySelectorAll("[data-s]").forEach(
            (b) =>
              (b.onclick = async () => {
                if (!confirm(`Ubah pesanan #${b.dataset.id} menjadi ${b.dataset.s}?`)) return;
                await ambil(
                  db.from("orders").update({ status: b.dataset.s }).eq("id", b.dataset.id),
                );
                render();
              }),
          );
        },
      };
    },
    async member() {
      const m = await ambil(
        db.from("profiles").select("*").order("created_at", { ascending: false }),
      );
      return {
        html: `<h1>Member</h1>${m.map((x) => `<div class="kartu baris"><b>${esc(x.username)}</b><span class="status">${x.role}</span><span class="kecil">${tgl(x.created_at)}</span></div>`).join("")}`,
      };
    },
    async pengaturan() {
      const s = await ambil(db.from("settings").select("*").single());
      return {
        html: `<h1>Tujuan pembayaran</h1><form id="fs">
        ${[
          ["dana", "Nomor DANA"],
          ["ovo", "Nomor OVO"],
          ["gopay", "Nomor GoPay"],
          ["qris_url", "Link gambar QRIS (https)"],
        ]
          .map(([k, l]) => `<label>${l}<input name="${k}" value="${esc(s[k])}"></label>`)
          .join("")}<button>Simpan</button></form>`,
        pasang() {
          $("#fs").onsubmit = async (e) => {
            e.preventDefault();
            await ambil(
              db
                .from("settings")
                .update(Object.fromEntries(new FormData(e.target)))
                .eq("id", 1),
            );
            toast("Disimpan");
          };
        },
      };
    },
  });
})();
