import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { abrirDestinoDaNotificacao, mostrarNotificacaoDoPush } from './plataforma/push/tratadoresDoServiceWorker.ts';

declare const self: ServiceWorkerGlobalScope;

void self.skipWaiting();
clientsClaim();

self.addEventListener('message', (evento) => {
  const mensagem: unknown = evento.data;
  if (typeof mensagem === 'object' && mensagem !== null && 'type' in mensagem && mensagem.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

self.addEventListener('push', (evento) => {
  evento.waitUntil(mostrarNotificacaoDoPush(self.registration, evento.data));
});

self.addEventListener('notificationclick', (evento) => {
  evento.waitUntil(abrirDestinoDaNotificacao(evento.notification, self.clients, self.location.origin));
});
