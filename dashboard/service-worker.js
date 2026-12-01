// MONEYWISE SERVICE WORKER

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Display a push notification
self.addEventListener("push", (event) => {
  let data = {
    title: "MoneyWise Budget Alert",
    body: "Check your monthly spending."
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch (error) {
      data.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "./moneywise-icon-192.png",
      badge: "./moneywise-icon-192.png",
      tag: "moneywise-budget-alert"
    })
  );
});

// Open MoneyWise when notification is tapped
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    self.clients.openWindow("./dashboard.html")
  );
});


// MONEYWISE OFFLINE SUPPORT
const CACHE_NAME = "moneywise-v1";

const APP_FILES = [
  "./",
  "./dashboard.html",
  "./dashboard.css",
  "./dashboard.js",
  "./manifest.json",
  "./moneywise-icon-192.png",
  "./moneywise-icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES))
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      return cached || fetch(event.request);
    })
  );
});
