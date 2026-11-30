// ============================================================
//  Service worker de Mi Caja: guarda los archivos para que
//  la app funcione sin internet.
//  IMPORTANTE: cada vez que cambies cualquier archivo de la app,
//  sube el número de VERSION para que los teléfonos se actualicen.
// ============================================================
const VERSION = "mi-caja-v14";

const ARCHIVOS = [
  "./",
  "./index.html",
  "./estilos.css",
  "./pdf.js",
  "./reporte.js",
  "./app.js",
  "./informes.js",
  "./negocio.js",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

// Instalación: guarda todos los archivos en caché
self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(ARCHIVOS))
  );
  self.skipWaiting();
});

// Activación: borra solo las cachés viejas de Mi Caja.
// (Otras apps del mismo dominio, como el cotizador, guardan las suyas: no se tocan.)
self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys().then((nombres) =>
      Promise.all(
        nombres
          .filter((n) => n.startsWith("mi-caja-") && n !== VERSION)
          .map((n) => caches.delete(n))
      )
    )
  );
  self.clients.claim();
});

// Peticiones: primero la caché, y si no está, internet
self.addEventListener("fetch", (evento) => {
  if (evento.request.method !== "GET") return;
  evento.respondWith(
    caches.match(evento.request).then((guardado) => guardado || fetch(evento.request))
  );
});