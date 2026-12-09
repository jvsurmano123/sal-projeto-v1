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
