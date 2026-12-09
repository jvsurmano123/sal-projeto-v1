(function () {
  const BANCO = 'central-campo';
  const TABELA = 'fila';

  function abrir() {
    return new Promise(function (resolver, rejeitar) {
      const pedido = indexedDB.open(BANCO);
      pedido.onsuccess = function () {
        resolver(pedido.result);
      };
      pedido.onerror = function () {
        rejeitar(pedido.error);
      };
    });
  }

  function todos(db) {
    return new Promise(function (resolver, rejeitar) {
      const transacao = db.transaction(TABELA, 'readonly');
      const pedido = transacao.objectStore(TABELA).getAll();
      pedido.onsuccess = function () {
        resolver(pedido.result);
      };
      pedido.onerror = function () {
        rejeitar(pedido.error);
      };
    });
  }

  function um(db, id) {
    return new Promise(function (resolver, rejeitar) {
      const transacao = db.transaction(TABELA, 'readonly');
      const pedido = transacao.objectStore(TABELA).get(id);
      pedido.onsuccess = function () {
        resolver(pedido.result);
      };
      pedido.onerror = function () {
        rejeitar(pedido.error);
      };
    });
  }

  function gravar(db, linha) {
    return new Promise(function (resolver, rejeitar) {
      const transacao = db.transaction(TABELA, 'readwrite');
      transacao.objectStore(TABELA).put(linha);
      transacao.oncomplete = function () {
        resolver(true);
      };
      transacao.onerror = function () {
        rejeitar(transacao.error);
      };
    });
  }

  window.duplicarFilaDoAparelho = async function (quantidade) {
    const db = await abrir();
    try {
      const linhas = await todos(db);
      if (linhas.length === 0) return { ok: false, ids: [] };
      const modelo = linhas[0];
      let maior = linhas.reduce(function (maiorOrdem, linha) {
        return Math.max(maiorOrdem, linha.ordem || 0);
      }, 0);
      const ids = [];
      for (let posicao = linhas.length; posicao < quantidade; posicao += 1) {
        maior += 1;
        const id = crypto.randomUUID();
        await gravar(db, {
          fazendaId: modelo.fazendaId,
          autorId: modelo.autorId,
          hoje: modelo.hoje,
          decisao: modelo.decisao,
          situacao: 'aguardando_envio',
          erro: null,
          enviadoEm: null,
          ordem: maior,
          id: id,
          lancamento: Object.assign({}, modelo.lancamento, { id: id }),
        });
        ids.push(id);
      }
      return { ok: true, ids: ids };
    } finally {
      db.close();
    }
  };

  window.marcarPayloadAntigoNoAparelho = async function (id, versao) {
    const db = await abrir();
    try {
      const linha = await um(db, id);
      if (linha === undefined) return false;
      await gravar(
        db,
        Object.assign({}, linha, {
          lancamento: Object.assign({}, linha.lancamento, { payloadVersao: versao }),
        }),
      );
      return true;
    } finally {
      db.close();
    }
  };
})();
