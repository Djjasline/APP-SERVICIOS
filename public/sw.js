const CACHE_NAME = "app-servicios-v16";
const VAPID_CACHE_NAME = "app-servicios-vapid";
const VAPID_PUBLIC_KEY_REQUEST = "/__vapid_public_key__";

const STATIC_ASSETS = [
  "/index.html",
  "/manifest.json",
  "/favicon.ico",
];
let VAPID_PUBLIC_KEY = null;

async function persistVapidPublicKey(key) {
  if (!key) return;

  const cache = await caches.open(VAPID_CACHE_NAME);
  await cache.put(VAPID_PUBLIC_KEY_REQUEST, new Response(key));
}

async function getVapidPublicKey() {
  if (VAPID_PUBLIC_KEY) return VAPID_PUBLIC_KEY;

  const cached = await caches.match(VAPID_PUBLIC_KEY_REQUEST);
  const key = cached ? (await cached.text()).trim() : "";
  VAPID_PUBLIC_KEY = key || null;
  return VAPID_PUBLIC_KEY;
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "SET_VAPID_PUBLIC_KEY") {
    VAPID_PUBLIC_KEY = event.data.key || null;
    event.waitUntil?.(persistVapidPublicKey(VAPID_PUBLIC_KEY));
  }
});

function setBadgeCount(count) {
  const value = Number(count) || 0;

  if ("setAppBadge" in self.registration) {
    return value > 0
      ? self.registration.setAppBadge(value)
      : self.registration.clearAppBadge?.() || Promise.resolve();
  }

  if (typeof navigator !== "undefined" && "setAppBadge" in navigator) {
    return value > 0
      ? navigator.setAppBadge(value)
      : navigator.clearAppBadge?.() || Promise.resolve();
  }

  return Promise.resolve();
}

async function getAppShellResponse() {
  const cachedResponse = await caches.match("/index.html");
  if (cachedResponse) return cachedResponse;

  try {
    return await fetch("/index.html", { cache: "reload" });
  } catch {
    return new Response("<!doctype html><title>APP Servicios ASTAP</title><p>Sin conexión.</p>", {
      headers: { "Content-Type": "text/html; charset=utf-8" },
      status: 503,
      statusText: "Service Unavailable",
    });
  }
}


// ─── INSTALL ────────────────────────────────────────────────────────────────
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
});

// ─── ACTIVATE ───────────────────────────────────────────────────────────────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames.map((cache) => {
          if (cache.startsWith("app-servicios-v") && ![CACHE_NAME, VAPID_CACHE_NAME].includes(cache)) return caches.delete(cache);
        })
      )
    )
  );
  self.clients.claim();
});

// ─── FETCH (cache estrategia network-first para API, cache-first para assets) ─
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) return;

  // Para llamadas a Supabase siempre ir a la red
  if (url.hostname.includes("supabase.co")) return;

  if (url.pathname.endsWith("/data/technical-manual-index.json")) {
    event.respondWith(fetch(event.request, { cache: "reload" }));
    return;
  }

  // El manifiesto puede cambiar la orientación de la app instalada; no servir
  // indefinidamente una copia antigua cuando hay conexión.
  if (url.pathname === "/manifest.json") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const response = await fetch(event.request, { cache: "no-cache" });
          if (response.ok && (response.headers.get("content-type") || "").includes("json")) {
            await cache.put("/manifest.json", response.clone()).catch(() => {});
            return response;
          }
        } catch {
          // Conservar la copia anterior para uso sin conexión.
        }
        return (await cache.match("/manifest.json")) || new Response("", { status: 503 });
      })()
    );
    return;
  }

  if (event.request.mode === "navigate" || url.pathname === "/" || url.pathname === "/index.html") {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(event.request, { cache: "no-cache" });
          if (networkResponse.ok && (networkResponse.headers.get("content-type") || "").includes("text/html")) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put("/index.html", networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        } catch {
          return getAppShellResponse();
        }
      })()
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const isScriptAsset = url.pathname.startsWith("/assets/") && /\.(?:js|mjs|css)$/.test(url.pathname);
      const isHtml = (response) => (response.headers.get("content-type") || "").includes("text/html");
      const cachedResponse = await cache.match(event.request);
      if (cachedResponse && !(isScriptAsset && isHtml(cachedResponse))) return cachedResponse;
      if (cachedResponse) await cache.delete(event.request);

      return fetch(event.request)
        .then((networkResponse) => {
          if (isScriptAsset && isHtml(networkResponse)) {
            return new Response("Recurso no disponible; actualice la aplicación.", { status: 502, statusText: "Invalid asset response" });
          }
          if (
            !networkResponse ||
            networkResponse.status !== 200 ||
            networkResponse.type !== "basic"
          ) {
            return networkResponse;
          }

          const responseClone = networkResponse.clone();
          cache.put(event.request, responseClone).catch(() => {});

          return networkResponse;
        })
        .catch(() => new Response("", { status: 504, statusText: "Gateway Timeout" }));
    })
  );
});

// ─── PUSH NOTIFICATION ──────────────────────────────────────────────────────
self.addEventListener("push", (event) => {
  let data = {
    title: "App Servicios",
    body: "Tienes una nueva notificación.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: "/" },
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      data.body = event.data.text();
    }
  }

  const badgeCount = Number(data.data?.badgeCount ?? data.badgeCount ?? 1) || 1;

  const badgePromise = setBadgeCount(badgeCount).catch(() => undefined);
  const notifyClientsPromise = clients
    .matchAll({ type: "window", includeUncontrolled: true })
    .then((clientList) => {
      clientList.forEach((client) => {
        client.postMessage({
          type: "PUSH_NOTIFICATION_RECEIVED",
          title: data.title,
          body: data.body,
          url: data.data?.url || "/notifications",
        });
      });
    })
    .catch(() => undefined);

  event.waitUntil(
    Promise.all([
      badgePromise,
      notifyClientsPromise,
      self.registration.showNotification(data.title, {
        body: data.body,
        icon: data.icon,
        badge: data.badge,
        tag: data.tag || `app-servicios-${Date.now()}`,
        data: data.data,
        silent: false,
        renotify: Boolean(data.tag),
        vibrate: [200, 100, 200],
        requireInteraction: data.requireInteraction ?? false,
      }),
    ])
  );
});

// ─── CLICK EN NOTIFICACIÓN ──────────────────────────────────────────────────
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || "/";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      // Si ya hay una ventana abierta, enfocarla y navegar
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          client.focus();
          client.navigate(targetUrl);
          return;
        }
      }
      // Si no hay ventana, abrir una nueva
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

// ─── PUSH SUBSCRIPTION CHANGE (renovación automática) ───────────────────────
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const vapidPublicKey = await getVapidPublicKey();

      if (!vapidPublicKey) {
        console.warn("[Push] No se puede renovar suscripción: falta VAPID_PUBLIC_KEY.");
        return;
      }

      const subscription = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const clients = await self.clients.matchAll();
      clients.forEach((client) =>
        client.postMessage({
          type: "PUSH_SUBSCRIPTION_CHANGED",
          subscription: subscription.toJSON(),
        })
      );
    })()
  );
});
