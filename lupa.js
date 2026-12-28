tutupLoader();
const pulih = location.hash.includes("type=recovery");
db.auth.onAuthStateChange((e) => e === "PASSWORD_RECOVERY" && formBaru());
function formBaru() {
  $("#form-lupa").hidden = true;
  $("#form-baru").hidden = false;
  robotBilang("Link-nya valid. Sekarang bikin kata sandi baru ya!", "senang");
}
if (pulih) formBaru();
$("#form-lupa").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target.elements, email = f.email.value.trim();
  robotBilang("Bentar, aku cek dulu...");
  const { data, error } = await db.rpc("cek_akun", { p_username: f.username.value.trim(), p_email: email });
  if (error) return robotBilang("Waduh, gagal ngecek. Coba lagi nanti ya.", "sedih");
  if (!data) return robotBilang("Maaf email/username tersebut tidak ditemukan nih mas bro", "sedih");
  const kirim = await db.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/lupa.html` });
  if (kirim.error) return robotBilang("Akunnya ada, tapi email gagal dikirim. Hubungi admin ya.", "sedih");
  robotBilang("Wuih, beneran no fake! Cek email kamu, klik link-nya buat ubah kata sandi. Kalau udah, login ya bro ku.", "senang");
};
$("#form-baru").onsubmit = async (e) => {
  e.preventDefault();
  const { error } = await db.auth.updateUser({ password: e.target.elements.p.value });
  if (error) return robotBilang(error.message, "sedih");
  await db.auth.signOut();
  robotBilang("Kata sandi udah diganti. Silakan login ya bro ku!", "senang");
  setTimeout(() => (location.href = "login.html"), 3500);
};
