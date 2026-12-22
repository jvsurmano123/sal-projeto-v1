(function () {
  const BANCO = 'central-campo';
  const PAYLOAD_VERSAO = 3;
  const REGRA_VERSAO = '2';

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

  function gravar(db, itens, fotos) {
    return new Promise(function (resolver, rejeitar) {
      const transacao = db.transaction(['fila', 'fotos'], 'readwrite');
      itens.forEach(function (item) {
        transacao.objectStore('fila').put(item);
      });
      fotos.forEach(function (foto) {
        transacao.objectStore('fotos').put(foto);
      });
      transacao.oncomplete = function () {
        resolver(true);
      };
      transacao.onerror = function () {
        rejeitar(transacao.error);
      };
    });
  }

  function avaliacao(pastoId, alturaCm) {
    return {
      pastoId: pastoId,
      condicao: 'boa',
      alturaCm: alturaCm,
      infestacao: 1,
      soloExpostoPct: 4,
      invasoras: null,
      perfilInvasoras: null,
      cupins: 'nenhum',
      erosao: 'nenhuma',
      cerca: 'boa',
      cocho: 'bom',
      aguada: 'boa',
      agricultura: null,
      observacao: null,
    };
  }

  function acharLigacao(pacote, retiroId) {
    return pacote.cochosDosLotes.find(function (ligacao) {
      const cocho = pacote.cochos.find(function (item) {
        return item.id === ligacao.cochoId;
      });
      const pasto = pacote.pastos.find(function (item) {
        return cocho !== undefined && item.id === cocho.pastoId;
      });
      const lote = pacote.lotes.find(function (item) {
        return item.id === ligacao.loteId && item.ativo;
      });
      const suplemento = pacote.suplementos.find(function (item) {
        return item.id === ligacao.suplementoId && item.pesoDoSacoKg !== null;
      });
      return pasto !== undefined && pasto.retiroId === retiroId && lote !== undefined && suplemento !== undefined;
    });
  }

  function distribuicao(ligacao) {
    return {
      cochoId: ligacao.cochoId,
      loteId: ligacao.loteId,
      suplementoId: ligacao.suplementoId,
      sacos: 6,
      instrucaoSacos: null,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
    };
  }

  function criarItem(estados, ordem, partes) {
    const id = crypto.randomUUID();
    return {
      id: id,
      fazendaId: estados.fazendaId,
      ordem: ordem,
      autorId: partes.autor.id,
      autorNome: partes.autor.nome,
      hoje: partes.hoje || estados.dia,
      decisao: 'pode',
      situacao: partes.situacao,
      erro: partes.erro ? { codigo: partes.erro, campo: null } : null,
      enviadoEm: partes.situacao === 'aceito' ? estados.instante : null,
      lancamento: {
        id: id,
        fazendaId: estados.fazendaId,
        diaFato: estados.dia,
        registradoEm: estados.instante,
        payloadVersao: PAYLOAD_VERSAO,
        regraVersao: REGRA_VERSAO,
        versoesConhecidas: {},
        tipo: partes.tipo,
        payload: partes.payload,
      },
    };
  }

  function criarFoto(estados, item, jpegBase64, erro) {
    return {
      id: crypto.randomUUID(),
      fazendaId: estados.fazendaId,
      eventoId: item.id,
      jpegBase64: jpegBase64,
      tiradaEm: estados.instante,
      latitude: null,
      longitude: null,
      precisaoM: null,
      situacao: erro === null ? 'aguardando_envio' : 'falhou',
      erro: erro === null ? null : { codigo: erro, campo: null },
    };
  }

  function lancamentosParaMostrar(estados, eu, pastos, ligacao) {
    return [
      {
        tipo: 'avaliacao_pasto',
        payload: avaliacao(pastos[0].id, 31),
        autor: estados.outraPessoa,
        situacao: 'aguardando_envio',
        erro: 'autor_fora_do_aparelho',
      },
      {
        tipo: 'avaliacao_pasto',
        payload: avaliacao(pastos[1].id, 28),
        autor: eu,
        situacao: 'recusado',
        erro: 'mes_fechado',
      },
      { tipo: 'avaliacao_pasto', payload: avaliacao(pastos[2].id, 35), autor: eu, situacao: 'aceito' },
      {
        tipo: 'distribuicao',
        payload: distribuicao(ligacao),
        autor: eu,
        situacao: 'aguardando_envio',
        hoje: estados.vespera,
      },
      { tipo: 'avaliacao_pasto', payload: avaliacao(pastos[3].id, 24), autor: eu, situacao: 'aguardando_envio' },
    ];
  }

  window.semearEstadosParaCapturar = async function (estados) {
    const db = await abrir();
    try {
      const pacotes = await lerTabela(db, 'pacotes');
      const perfis = await lerTabela(db, 'perfis');
      const pacote = pacotes.find(function (item) {
        return item.fazendaId === estados.fazendaId;
      });
      const perfil = perfis[0];
      if (pacote === undefined || perfil === undefined) return null;
      const ligacao = acharLigacao(pacote, estados.retiroId);
      if (ligacao === undefined) return null;
      const pastos = pacote.pastos.filter(function (pasto) {
        return pasto.retiroId === estados.retiroId;
      });
      const eu = { id: perfil.usuarioId, nome: perfil.nome };
      const itens = lancamentosParaMostrar(estados, eu, pastos, ligacao).map(function (parte, posicao) {
        return criarItem(estados, posicao + 1, parte);
      });
      const imagens = window.desenharFotosDeTeste(3);
      await gravar(db, itens, [
        criarFoto(estados, itens[0], imagens[0], null),
        criarFoto(estados, itens[2], imagens[1], 'foto_invalida'),
        criarFoto(estados, itens[4], imagens[2], null),
      ]);
      return { cochoId: ligacao.cochoId, loteId: ligacao.loteId };
    } finally {
      db.close();
    }
  };
})();
