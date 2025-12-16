// --- CONFIGURAÇÃO DE VERSÃO ---
// IMPORTANTE: Toda vez que você atualizar o código do site,
// mude este número (v1 -> v2 -> v3...).
// Isso força o navegador dos usuários a baixar a nova versão imediatamente.
const CACHE_NAME = 'studyflow-v1';

const urlsToCache = [
  './',
  './index.html',
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
];

self.addEventListener('install', (event) => {
  // Força o novo Service Worker a assumir o controle imediatamente
  self.skipWaiting();
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Cache hit - return response
        if (response) {
          return response;
        }
        return fetch(event.request);
      })
  );
});

self.addEventListener('activate', (event) => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            // Apaga o cache antigo (versão anterior) para liberar espaço e garantir atualização
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      // Diz aos navegadores abertos para usarem a nova versão agora
      return self.clients.claim();
    })
  );
});