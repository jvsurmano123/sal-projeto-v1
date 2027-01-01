(function () {
  const BANCO = 'central-campo';
  const LARGURA = 800;
  const ALTURA = 600;
  const BLOCO = 40;
  const CORES = 360;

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

  function lerTabela(db, tabela) {
    return new Promise(function (resolver, rejeitar) {
      const pedido = db.transaction(tabela, 'readonly').objectStore(tabela).getAll();
      pedido.onsuccess = function () {
        resolver(pedido.result);
      };
      pedido.onerror = function () {
        rejeitar(pedido.error);
      };
    });
  }

  function codigoDoErro(linha) {
    return linha.erro === null || linha.erro === undefined ? null : linha.erro.codigo;
  }

  window.lerAparelhoDoCampo = async function () {
    const db = await abrir();
    try {
      const fila = await lerTabela(db, 'fila');
      const fotos = await lerTabela(db, 'fotos');
      fila.sort(function (uma, outra) {
        return uma.ordem - outra.ordem;
      });
      return {
        itens: fila.map(function (linha) {
          return {
            id: linha.lancamento.id,
            autorId: linha.autorId,
            situacao: linha.situacao,
            erro: codigoDoErro(linha),
            alturaCm: linha.lancamento.payload.alturaCm,
          };
        }),
        fotos: fotos.map(function (foto) {
          return {
            id: foto.id,
            eventoId: foto.eventoId,
            situacao: foto.situacao,
            erro: codigoDoErro(foto),
            bytes: atob(foto.jpegBase64).length,
          };
        }),
      };
    } finally {
      db.close();
    }
  };

  function desenharFoto(numero) {
    const tela = document.createElement('canvas');
    tela.width = LARGURA;
    tela.height = ALTURA;
    const pincel = tela.getContext('2d');
    for (let x = 0; x < LARGURA; x += BLOCO) {
      for (let y = 0; y < ALTURA; y += BLOCO) {
        const cor = (x * 7 + y * 13 + numero * 47) % CORES;
        pincel.fillStyle = 'hsl(' + String(cor) + ' 60% 45%)';
        pincel.fillRect(x, y, BLOCO, BLOCO);
      }
    }
    pincel.fillStyle = 'white';
    pincel.font = 'bold 240px sans-serif';
    pincel.fillText(String(numero), BLOCO, ALTURA - BLOCO);
    return tela.toDataURL('image/jpeg', 0.8).split(',')[1];
  }

  window.desenharFotosDeTeste = function (quantidade) {
    return Array.from({ length: quantidade }, function (_, posicao) {
      return desenharFoto(posicao + 1);
    });
  };
})();
