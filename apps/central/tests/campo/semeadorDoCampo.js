(function () {
  let campo = null;
  let perfil = null;

  function embalagemDoInsumo(foto, insumoId) {
    const achada = foto.embalagens.find(function (embalagem) {
      return embalagem.insumoId === insumoId;
    });
    return achada === undefined ? null : achada;
  }

  function fatosDaFazenda(foto) {
    const chuvas = foto.pluviometros.map(function (pluviometro) {
      return {
        tipo: 'chuva',
        payload: {
          retiroId: pluviometro.retiroId,
          leituras: [{ pluviometroId: pluviometro.id, milimetros: 7 }],
        },
      };
    });
    const avaliacoes = foto.pastos.map(function (pasto) {
      return {
        tipo: 'avaliacao_pasto',
        payload: {
          pastoId: pasto.id,
          condicao: 'boa',
          alturaCm: 22,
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
        },
      };
    });
    const primeiro = foto.insumos[0];
    const entradas =
      primeiro === undefined
        ? []
        : [
            {
              tipo: 'estoque_entrada',
              payload: {
                insumoId: primeiro.id,
                embalagemId: null,
                embalagens: 10,
                observacao: null,
              },
            },
          ];
    return [].concat(chuvas, avaliacoes, entradas);
  }

  window.prepararSemeadorDoCampo = async function () {
    const ambiente = await import('/src/app/ambiente.ts');
    const composicao = await import('/src/app/composicao.ts');
    campo = composicao.comporCampo(ambiente.lerAmbienteDoBuild(), window);
    const abertura = await campo.abrirCampo();
    if (abertura.tipo !== 'pronto') {
      campo = null;
      return { ok: false, ids: [], motivo: 'abertura:' + abertura.tipo };
    }
    perfil = abertura.perfil;
    return { ok: true, ids: [] };
  };

  window.lerDadosDoConflito = async function (fazendaId) {
    if (campo === null) return null;
    const lido = await campo.lerCampo(fazendaId);
    if (lido === null) return null;
    const foto = lido.foto;
    const causa = foto.causasDeMorte.find(function (item) {
      return item.exigeDescricao !== true;
    });
    const lote = foto.lotes.find(function (item) {
      return (
        item.ativo === true &&
        item.pastoId !== null &&
        item.composicao.length >= 2 &&
        item.composicao[0].cabecas >= 2 &&
        item.composicao[1].cabecas >= 1
      );
    });
    if (causa === undefined || lote === undefined) return null;
    const destino = foto.pastos.find(function (pasto) {
      return pasto.id !== lote.pastoId;
    });
    if (destino === undefined) return null;
    return {
      loteId: lote.id,
      loteNome: lote.nome,
      causaId: causa.id,
      pastoDestinoId: destino.id,
      morte: { composicaoId: lote.composicao[0].id, cabecas: 1 },
      transferencia: { composicaoId: lote.composicao[1].id, cabecas: lote.composicao[1].cabecas },
    };
  };

  window.lerDadosDaCompra = async function (fazendaId) {
    if (campo === null) return null;
    const lido = await campo.lerCampo(fazendaId);
    if (lido === null) return null;
    const lote = lido.foto.lotes.find(function (item) {
      return item.ativo === true && item.pastoId !== null && item.composicao.length >= 1;
    });
    if (lote === undefined) return null;
    const linha = lote.composicao[0];
    return {
      loteId: lote.id,
      pastoId: lote.pastoId,
      linha: {
        categoriaId: linha.categoriaId,
        sexo: linha.sexo,
        era: linha.era,
        racaId: linha.racaId,
        racaFazendaId: linha.racaFazendaId,
      },
    };
  };

  window.contarPendentesDoAparelho = async function (fazendaId) {
    if (campo === null) return -1;
    const lido = await campo.lerCampo(fazendaId);
    if (lido === null) return -1;
    return lido.fila.filter(function (item) {
      return item.situacao === 'aguardando_envio';
    }).length;
  };

  window.lancarFatoDeTeste = async function (opcoes) {
    if (campo === null || perfil === null) return { ok: false, ids: [], motivo: 'sem_preparo' };
    const lancado = await campo.lancarNoCampo({
      usuario: perfil.usuario,
      fazendaId: opcoes.fazendaId,
      diaFato: opcoes.dia,
      fato: opcoes.fato,
    });
    if (!lancado.ok) return { ok: false, ids: [], motivo: 'lancar:' + lancado.erro.codigo };
    return { ok: true, ids: [lancado.valor.id] };
  };

  window.semearCampoDeTeste = async function (opcoes) {
    if (campo === null || perfil === null) {
      return { ok: false, ids: [], motivo: 'sem_preparo' };
    }
    const lido = await campo.lerCampo(opcoes.fazendaId);
    if (lido === null) {
      return { ok: false, ids: [], motivo: 'sem_pacote' };
    }
    const disponiveis = fatosDaFazenda(lido.foto);
    if (disponiveis.length === 0) {
      return { ok: false, ids: [], motivo: 'sem_tipos' };
    }
    const ids = [];
    for (let indice = 0; indice < opcoes.quantidade; indice += 1) {
      const fato = disponiveis[(opcoes.inicio + indice) % disponiveis.length];
      const lancado = await campo.lancarNoCampo({
        usuario: perfil.usuario,
        fazendaId: opcoes.fazendaId,
        diaFato: opcoes.dia,
        fato: fato,
      });
      if (!lancado.ok) {
        return { ok: false, ids: ids, motivo: 'lancar:' + lancado.erro.codigo };
      }
      ids.push(lancado.valor.id);
    }
    return { ok: true, ids: ids };
  };
})();
