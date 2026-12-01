/* Rango · service worker del app del garçom: recibe los avisos (Web Push) con la pantalla bloqueada */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: "Rango", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Rango Garçom", {
    body: d.body || "",
    tag: d.tag || undefined,
    renotify: Boolean(d.tag),
    icon: "/icons/garcom-192.png",
    badge: "/icons/badge-96.png",
    vibrate: [200, 100, 200],
    data: { url: d.url || "/garcom" },
  }));
});

// tocar el aviso abre (o trae al frente) el app del garçom
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/garcom";
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = all.find((c) => new URL(c.url).pathname.startsWith("/garcom"));
    if (open) { await open.focus(); return; }
    await self.clients.openWindow(url);
  })());
});
