"use strict";

const CACHE_NAME = "mamanbol-shell-v7";
const SHELL_FILES = [
  "./",
  "./index.html",
  "./MamanBol.html",
  "./404.html",
  "./admin.html",
  "./articles.html",
  "./careers.html",
  "./lessons.html",
  "./profession.html",
  "./profile.html",
  "./tests.html",
  "./about.html",
  "./institutions.html",
  "./shop.html",
  "./style.css",
  "./script.js",
  "./manifest.webmanifest",
  "./mamanbol-icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(SHELL_FILES.map((file) => new URL(file, self.registration.scope).href))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("mamanbol-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);

  if (request.method !== "GET" || requestUrl.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    const networkResponse = fetch(request);
    event.respondWith(
      networkResponse.catch(async () => {
        const cachedPage = await caches.match(request);
        return cachedPage || caches.match(new URL("./MamanBol.html", self.registration.scope));
      })
    );
    event.waitUntil(
      networkResponse.then((response) => {
        if (!response.ok) return;
        return caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
      }, () => undefined)
    );
    return;
  }

  const networkResponse = fetch(request).then((response) => {
    if (!response.ok) return response;
    return caches.open(CACHE_NAME)
      .then((cache) => cache.put(request, response.clone()))
      .then(() => response);
  });
  event.respondWith(
    caches.match(request).then((cached) => cached || networkResponse)
  );
  event.waitUntil(networkResponse.then(() => undefined, () => undefined));
});
