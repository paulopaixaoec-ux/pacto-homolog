/* PACTOX · service worker de transição.
   Substitui o worker antigo no mesmo caminho e escopo (./sw.js, escopo ./).
   Só apaga caches locais e se desinstala. Não atende pedidos de rede. */
'use strict';

var DESTINO = 'https://pactox-homolog.onrender.com/';

self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var nomes = await caches.keys();
    await Promise.all(nomes.map(function (nome) { return caches.delete(nome); }));
    await self.clients.claim();
    await self.registration.unregister();
    var janelas = await self.clients.matchAll({ type: 'window' });
    await Promise.all(janelas.map(function (janela) {
      try { return janela.navigate(DESTINO); } catch (e) { return null; }
    }));
  })());
});
