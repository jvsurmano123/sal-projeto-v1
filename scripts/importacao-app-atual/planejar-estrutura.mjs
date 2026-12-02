export const FUSO_PROVISORIO = 'America/Sao_Paulo';

export const TABELAS_DE_ORIGEM = { fazenda: 'farms', retiro: 'retiros', pasto: 'pastures' };

const CASAS_DA_FRACAO = 10000;

const ehNumeroPositivo = (valor) => typeof valor === 'number' && Number.isFinite(valor) && valor > 0;

export function areaOficialDoPasto(totalAreaHa) {
  return ehNumeroPositivo(totalAreaHa) ? Math.round(totalAreaHa * CASAS_DA_FRACAO) / CASAS_DA_FRACAO : null;
}

export function aeeFracaoDoPercentual(effectiveAreaPct) {
  if (!ehNumeroPositivo(effectiveAreaPct) || effectiveAreaPct > 100) return null;
  return Math.round(effectiveAreaPct * 100) / CASAS_DA_FRACAO;
}

const temTexto = (texto) => typeof texto === 'string' && texto.trim() !== '';

export function forrageiraSugeridaDoPasto({ especieTexto, especieCodigo, tipoTexto, tipoCodigo }) {
  if (temTexto(especieTexto)) return especieCodigo ?? null;
  if (temTexto(tipoTexto)) return tipoCodigo ?? null;
  return null;
}

const chaveDoDePara = (tabelaOrigem, idOrigem, tabelaDestino) => `${tabelaOrigem}:${idOrigem}:${tabelaDestino}`;

export function planejarImportacaoDaEstrutura({ origem, destino, autorId, gerarId }) {
  const idsExistentes = new Map(
    destino.dePara.map((ligacao) => [
      chaveDoDePara(ligacao.tabelaOrigem, ligacao.idOrigem, ligacao.tabelaDestino),
      ligacao.idDestino,
    ]),
  );
  const pastosComParametro = new Set(destino.pastosComParametro);
  const revisoes = new Map(destino.revisoesDePasto.map((revisao) => [revisao.pastoOrigemId, revisao]));

  const plano = {
    clientes: [],
    fazendas: [],
    retiros: [],
    pastos: [],
    parametros: [],
    revisoesPendentes: [],
    dePara: [],
    foraDaImportacao: { retirosSemFazenda: 0, pastosSemRetiro: 0 },
  };

  const resolverId = (tabelaOrigem, idOrigem, tabelaDestino) => {
    const existente = idsExistentes.get(chaveDoDePara(tabelaOrigem, idOrigem, tabelaDestino));
    if (existente) return { id: existente, ehNovo: false };
    const id = gerarId(`${tabelaOrigem}:${idOrigem}:${tabelaDestino}`);
    plano.dePara.push({ tabelaOrigem, idOrigem, tabelaDestino, idDestino: id });
    return { id, ehNovo: true };
  };

  const fazendaDaOrigem = new Map();
  for (const fazenda of origem.fazendas) {
    const destinoDaFazenda = resolverId(TABELAS_DE_ORIGEM.fazenda, fazenda.id, 'fazenda');
    fazendaDaOrigem.set(fazenda.id, destinoDaFazenda.id);
    if (!destinoDaFazenda.ehNovo) continue;
    const cliente = resolverId(TABELAS_DE_ORIGEM.fazenda, fazenda.id, 'cliente');
    if (cliente.ehNovo) plano.clientes.push({ id: cliente.id, nome: fazenda.nome });
    plano.fazendas.push({ id: destinoDaFazenda.id, clienteId: cliente.id, nome: fazenda.nome, fuso: FUSO_PROVISORIO });
  }

  const retiroDaOrigem = new Map();
  for (const retiro of origem.retiros) {
    const fazendaId = fazendaDaOrigem.get(retiro.fazendaOrigemId);
    if (!fazendaId) {
      plano.foraDaImportacao.retirosSemFazenda += 1;
      continue;
    }
    const destinoDoRetiro = resolverId(TABELAS_DE_ORIGEM.retiro, retiro.id, 'retiro');
    retiroDaOrigem.set(retiro.id, { retiroId: destinoDoRetiro.id, fazendaId });
    if (destinoDoRetiro.ehNovo) plano.retiros.push({ id: destinoDoRetiro.id, fazendaId, nome: retiro.nome });
  }

  for (const pasto of origem.pastos) {
    const retiro = retiroDaOrigem.get(pasto.retiroOrigemId);
    if (!retiro) {
      plano.foraDaImportacao.pastosSemRetiro += 1;
      continue;
    }
    const destinoDoPasto = resolverId(TABELAS_DE_ORIGEM.pasto, pasto.id, 'pasto');
    if (destinoDoPasto.ehNovo) {
      plano.pastos.push({
        id: destinoDoPasto.id,
        fazendaId: retiro.fazendaId,
        retiroId: retiro.retiroId,
        nome: pasto.nome,
        areaOficialHa: areaOficialDoPasto(pasto.areaHa),
      });
    }
    if (pastosComParametro.has(destinoDoPasto.id)) continue;

    const revisao = revisoes.get(pasto.id);
    const ehRevisado = revisao?.revisado === true;
    const aeeDaOrigem = aeeFracaoDoPercentual(pasto.aeePct);
    const forrageiraCodigo = ehRevisado ? revisao.forrageiraCodigo : forrageiraSugeridaDoPasto(pasto);
    const aeeFracao = ehRevisado ? (revisao.aeeFracao ?? aeeDaOrigem) : aeeDaOrigem;
    const forrageiraId = forrageiraCodigo ? destino.forrageiras[forrageiraCodigo] : undefined;

    if (forrageiraId && aeeFracao !== null) {
      plano.parametros.push({
        id: gerarId(`pastures:${pasto.id}:pasto_parametro`),
        fazendaId: retiro.fazendaId,
        pastoId: destinoDoPasto.id,
        forrageiraId,
        aeeFracao,
        autorId,
      });
    } else if (!revisao) {
      plano.revisoesPendentes.push({
        id: gerarId(`pastures:${pasto.id}:revisao_forrageira_pasto`),
        fazendaId: retiro.fazendaId,
        pastoOrigemId: pasto.id,
        forrageiraCodigo: forrageiraId ? forrageiraCodigo : null,
        aeeFracao: aeeDaOrigem,
      });
    }
  }

  return plano;
}
