self.addEventListener("push", (e) => {
  const d = e.data?.json() || {};
  e.waitUntil(self.registration.showNotification(d.judul || "Pesanan baru", {
    body: d.isi || "", tag: d.tag, data: "admin.html#pesanan",
    icon: "https://cdn.zass.in/OM2nSdFG9r.jpg",
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data));
});
