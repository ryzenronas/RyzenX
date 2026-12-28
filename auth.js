tutupLoader();

function kirim(id, aksi) {
  const form = $(id);
  if (!form) return;

  form.onsubmit = async (e) => {
    e.preventDefault();

    const tombol = form.querySelector("button:not([type=button])");
    tombol.disabled = true;

    try {
      await aksi(Object.fromEntries(new FormData(form)));
    } catch (err) {
      toast(err.message || "Terjadi kesalahan.");

      if (id === "#form-login") {
        botGagal(form.elements.username.value, err);
      }
    } finally {
      tombol.disabled = false;
    }
  };
}

async function masuk(email, password) {
  const { error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if (error) throw error;
  sessionStorage.removeItem("ryzen_guest");
}

kirim("#form-login", async (d) => {

  const { data: email, error } = await db.rpc("login_email", {
    p_username: d.username,
    p_password: d.password
  });

  if (error) throw error;

  if (!email) {
    throw new Error(
      "Username atau password salah."
    );
  }

  await masuk(email, d.password);

  toast(
    `Selamat ${d.username}, username dan password kamu benar. Tunggu sebentar ya.`
  );

  await new Promise(resolve => setTimeout(resolve, 1800));

  location.replace("index.html");
});

kirim("#form-register", async (d) => {

  if (d.password !== d.konfirmasi) {
    throw new Error("Konfirmasi password tidak sama.");
  }

  const username = d.username.toLowerCase();

  const cek = await db.rpc("username_dipakai", {
    p_username: username
  });

  if (cek.error) throw cek.error;

  if (cek.data) {
    throw new Error("Username sudah dipakai.");
  }

  toast("Mendaftarkan akun...");

  const { data, error } = await db.auth.signUp({
    email: d.email,
    password: d.password,
    options: {
      data: { username }
    }
  });

  if (error) throw error;

  if (data.session) {
    sessionStorage.removeItem("ryzen_guest");
    location.replace("index.html");
  } else {
    toast("Akun dibuat. Silakan cek email untuk konfirmasi.");
  }
});

const tombolTamu = $("#login-tamu");

if (tombolTamu) {
  tombolTamu.onclick = () => {

    sessionStorage.setItem(
      "ryzen_guest",
      "true"
    );

    location.replace("app.html#home");
  };
}
