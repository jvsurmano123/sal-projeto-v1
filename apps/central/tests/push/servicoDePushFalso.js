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

  let permissao = 'default';
  globalThis.pedidosDePermissaoDePush = 0;
  Object.defineProperty(Notification, 'permission', {
    configurable: true,
    get: function () {
      return permissao;
    },
  });
  Notification.requestPermission = function () {
    globalThis.pedidosDePermissaoDePush += 1;
    permissao = 'granted';
    return Promise.resolve(permissao);
  };
  PushManager.prototype.permissionState = function () {
    return Promise.resolve(permissao === 'granted' ? 'granted' : 'prompt');
  };

  PushManager.prototype.subscribe = function () {
    atual = criar();
    return Promise.resolve(atual);
  };
  PushManager.prototype.getSubscription = function () {
    return Promise.resolve(atual);
  };
})();
