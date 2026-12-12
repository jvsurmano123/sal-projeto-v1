(function () {
  const falsa = globalThis.inscricaoDePushFalsa;
  if (falsa === undefined) return;
  let atual = null;

  function criar() {
    return {
      endpoint: falsa.endpoint,
      expirationTime: null,
      options: { userVisibleOnly: true, applicationServerKey: null },
      getKey: function () {
        return null;
      },
      toJSON: function () {
        return { endpoint: falsa.endpoint, keys: { p256dh: falsa.p256dh, auth: falsa.auth } };
      },
      unsubscribe: function () {
        atual = null;
        return Promise.resolve(true);
      },
    };
  }

  PushManager.prototype.subscribe = function () {
    atual = criar();
    return Promise.resolve(atual);
  };
  PushManager.prototype.getSubscription = function () {
    return Promise.resolve(atual);
  };
})();
