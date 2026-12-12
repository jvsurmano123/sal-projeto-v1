(function () {
  const falsa = globalThis.inscricaoDePushFalsa;
  if (falsa === undefined) return;
  const CHAVE_DA_INSCRICAO = 'teste:push:inscrito';
  const CHAVE_DA_PERMISSAO = 'teste:push:permissao';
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
        localStorage.removeItem(CHAVE_DA_INSCRICAO);
        return Promise.resolve(true);
      },
    };
  }

  let permissao = localStorage.getItem(CHAVE_DA_PERMISSAO) ?? 'default';
  if (localStorage.getItem(CHAVE_DA_INSCRICAO) !== null) atual = criar();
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
    localStorage.setItem(CHAVE_DA_PERMISSAO, permissao);
    return Promise.resolve(permissao);
  };
  PushManager.prototype.permissionState = function () {
    return Promise.resolve(permissao === 'granted' ? 'granted' : 'prompt');
  };

  PushManager.prototype.subscribe = function () {
    atual = criar();
    localStorage.setItem(CHAVE_DA_INSCRICAO, '1');
    return Promise.resolve(atual);
  };
  PushManager.prototype.getSubscription = function () {
    return Promise.resolve(atual);
  };
})();
