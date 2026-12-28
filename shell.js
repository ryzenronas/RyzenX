const I = (e, h, t) =>
  `<a href="#${h}"><i>${e}</i>${t}</a>`;

function pasangMenu(admin) {
  if ($(".bawah")) return;

  document.querySelector("body > nav")?.remove();

  $("#keluar").hidden = isGuest();

  $("header").insertAdjacentHTML(
    "afterbegin",
    `<button id="buka" aria-label="Menu">☰</button>`
  );

  document.body.insertAdjacentHTML("beforeend", `
    <div id="tirai" hidden></div>

    <aside>
      <div class="profil" id="profil"></div>

      <nav>
        ${I("👤", "akun", "My Profile")}
        ${I("🧾", "pesanan", "Riwayat")}

        ${
          admin
            ? I("👥", "member", "Member") +
              I("💳", "pengaturan", "Pembayaran")
            : I("🛒", "keranjang", "Keranjang") +
              I("🎧", "bantuan", "Bantuan")
        }

        <a href="#" id="logout">
          <i>🚪</i>Logout
        </a>
      </nav>
    </aside>

    <div id="lembar" hidden>
      ${I("⚙️", "generator", "Generator")}
      ${I("⬇️", "downloader", "Downloader")}
      ${I("🎵", "backsound", "BackSound")}
      ${I("⬆️", "upload", "Upload")}
    </div>

    <nav class="bawah">
      ${I("🏠", "home", "Beranda")}
      ${I("📦", "produk", "Produk")}
      <button id="plus" aria-label="Lainnya">+</button>
      ${I("⭐", "testimoni", "Testimoni")}
      ${I("ℹ️", "info", "Info")}
    </nav>
  `);

  const tutup = () => {
    document.body.classList.remove("samping");
    $("#lembar").hidden = true;
    $("#tirai").hidden = true;
  };

  $("#buka").onclick = () => {
    document.body.classList.add("samping");
    $("#tirai").hidden = false;
  };

  $("#plus").onclick = () => {
    if (isGuest()) {
      popupGuest("menggunakan fitur tambahan");
      return;
    }

    const buka = $("#lembar").hidden;
    tutup();

    $("#lembar").hidden = !buka;
    $("#tirai").hidden = !buka;
  };

  $("#tirai").onclick = tutup;

  window.addEventListener("hashchange", tutup);

  $("#logout").onclick = async (e) => {
    e.preventDefault();

    if (isGuest()) {
      sessionStorage.removeItem("ryzen_guest");
      location.replace("login.html");
      return;
    }

    $("#keluar").click();
  };

  isiProfil(admin);
}

async function isiProfil(admin) {
  const profil = $("#profil");

  if (isGuest()) {
    profil.innerHTML = `
      <img src="${CONFIG.logo}" alt="">
      <b>Tamu</b>
      <span>GUEST MODE</span>
    `;
    return;
  }

  const {
    data: { user }
  } = await db.auth.getUser();

  if (!user) return;

  const nama =
    user.user_metadata?.username ||
    user.email.split("@")[0];

  profil.innerHTML = `
    <img src="${aman(user.user_metadata?.foto) || CONFIG.logo}" alt="">
    <b>${esc(nama)}</b>
    <span>${admin ? "ADMIN" : "MEMBER"}</span>
  `;
}
