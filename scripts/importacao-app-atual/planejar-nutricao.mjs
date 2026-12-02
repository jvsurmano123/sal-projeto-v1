import { diaDaFazenda } from './planejar-lotes.mjs';

const TIPOS_PELO_NOME = [
  ['proteinad', 'proteinado'],
  ['energetic', 'energetico'],
  ['racao', 'racao'],
  ['mineral', 'mineral'],
];
const CONSUMO_MINIMO_G = 1;
const CONSUMO_MAXIMO_G = 5000;
const KG_POR_TONELADA = 1000;
const CASAS_DO_CUSTO = 10000;
const CASAS_DO_PESO = 1000;
const CASAS_DA_INCLUSAO = 1000000;
const CEM_POR_CENTO = 100;

const comoNumero = (valor) => (typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor);
const numeroPositivo = (valor) => {
  const numero = comoNumero(valor);
  return typeof numero === 'number' && Number.isFinite(numero) && numero > 0 ? numero : null;
};
const arredondar = (valor, casas) => Math.round(valor * casas) / casas;
const semAcento = (texto) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export function tipoDoSuplemento(nome) {
  const normalizado = semAcento(String(nome ?? ''));
  return TIPOS_PELO_NOME.find(([trecho]) => normalizado.includes(trecho))?.[1] ?? null;
}

export function consumoDeReferencia(consumoGDia) {
  const consumo = numeroPositivo(consumoGDia);
  if (consumo === null) return null;
  const inteiro = Math.round(consumo);
  return inteiro >= CONSUMO_MINIMO_G && inteiro <= CONSUMO_MAXIMO_G ? inteiro : null;
}

export function custoPorKg(custoPorTonelada) {
  const custo = numeroPositivo(custoPorTonelada);
  if (custo === null) return null;
  const porKg = arredondar(custo / KG_POR_TONELADA, CASAS_DO_CUSTO);
  return porKg > 0 ? porKg : null;
}

export function pesoDoSaco(bagWeightKg) {
  const peso = numeroPositivo(bagWeightKg);
  return peso === null ? null : arredondar(peso, CASAS_DO_PESO);
}

export function inclusaoDaFormula(inclusaoPct) {
  const pct = numeroPositivo(inclusaoPct);
  if (pct === null || pct > CEM_POR_CENTO) return null;
  const fracao = arredondar(pct / CEM_POR_CENTO, CASAS_DA_INCLUSAO);
  return fracao > 0 ? fracao : null;
}

export const nomeDaEmbalagem = (pesoKg) => `Saco ${String(pesoKg).replace('.', ',')} kg`;

export function nomeLivre(nome, usados) {
  const base = String(nome ?? '').trim();
  let candidato = base;
  for (let n = 2; usados.has(candidato.toLowerCase()); n += 1) candidato = `${base} (${n})`;
  usados.add(candidato.toLowerCase());
  return candidato;
}

const chaveDoDePara = (tabelaOrigem, idOrigem, tabelaDestino) => `${tabelaOrigem}:${idOrigem}:${tabelaDestino}`;

const ordemDeCriacao = (a, b) =>
  String(a.criadoEm).localeCompare(String(b.criadoEm)) || String(a.id).localeCompare(String(b.id));

const nomesUsados = (nomesPorFazenda) => {
  const usados = new Map();
  return (fazendaId) => {
    if (!usados.has(fazendaId)) {
      usados.set(fazendaId, new Set((nomesPorFazenda[fazendaId] ?? []).map((nome) => String(nome).trim().toLowerCase())));
    }
    return usados.get(fazendaId);
  };
};

const nomeValido = (nome) => typeof nome === 'string' && nome.trim() !== '';

export function planejarImportacaoDaNutricao({ origem, destino, autorId, gerarId }) {
  const idDe = new Map(
    destino.ligacoes.map((ligacao) => [
      chaveDoDePara(ligacao.tabelaOrigem, ligacao.idOrigem, ligacao.tabelaDestino),
      ligacao.idDestino,
    ]),
  );
  const fazendaDe = (fazendaOrigemId) => idDe.get(chaveDoDePara('farms', fazendaOrigemId, 'fazenda'));
  const pesoPorFazenda = new Map(origem.fazendas.map((fazenda) => [fazenda.id, pesoDoSaco(fazenda.pesoDoSacoKg)]));
  const nomesDeSuplemento = nomesUsados(destino.nomesDeSuplemento);
  const nomesDeInsumo = nomesUsados(destino.nomesDeInsumo);
  const lotesComSuplementoAtual = new Set(destino.lotesComSuplementoAtual);

  const plano = {
    suplementos: [],
    embalagens: [],
    insumos: [],
    formulas: [],
    versoesDeFormula: [],
    ingredientesDaFormula: [],
    suplementosAtuaisDeLote: [],
    dePara: [],
    foraDaImportacao: { suplementosSemFazendaOuNome: 0, insumosSemFazendaOuNome: 0, inclusoesForaDaFormula: 0 },
  };
  const ligar = (tabelaOrigem, idOrigem, tabelaDestino, idDestino) => {
    idDe.set(chaveDoDePara(tabelaOrigem, idOrigem, tabelaDestino), idDestino);
    plano.dePara.push({ tabelaOrigem, idOrigem, tabelaDestino, idDestino });
  };

  const fazendaDoSuplemento = new Map();
  for (const suplemento of [...origem.suplementos].sort(ordemDeCriacao)) {
    const fazendaId = fazendaDe(suplemento.fazendaOrigemId);
    if (!fazendaId || !nomeValido(suplemento.nome)) {
      plano.foraDaImportacao.suplementosSemFazendaOuNome += 1;
      continue;
    }
    fazendaDoSuplemento.set(suplemento.id, { fazendaId, fazendaOrigemId: suplemento.fazendaOrigemId });
    if (idDe.has(chaveDoDePara('supplements', suplemento.id, 'suplemento'))) continue;

    const suplementoId = gerarId(`supplements:${suplemento.id}:suplemento`);
    plano.suplementos.push({
      id: suplementoId,
      fazendaId,
      nome: nomeLivre(suplemento.nome, nomesDeSuplemento(fazendaId)),
      tipo: tipoDoSuplemento(suplemento.nome),
      consumoReferenciaG: consumoDeReferencia(suplemento.consumoGDia),
    });
    ligar('supplements', suplemento.id, 'suplemento', suplementoId);

    const peso = pesoPorFazenda.get(suplemento.fazendaOrigemId) ?? null;
    if (peso !== null) {
      const embalagemId = gerarId(`supplements:${suplemento.id}:embalagem`);
      plano.embalagens.push({ id: embalagemId, fazendaId, suplementoId, nome: nomeDaEmbalagem(peso), pesoKg: peso });
      ligar('supplements', suplemento.id, 'embalagem', embalagemId);
    }
  }

  const fazendaDoInsumo = new Map();
  for (const insumo of [...origem.insumos].sort(ordemDeCriacao)) {
    const fazendaId = fazendaDe(insumo.fazendaOrigemId);
    if (!fazendaId || !nomeValido(insumo.nome)) {
      plano.foraDaImportacao.insumosSemFazendaOuNome += 1;
      continue;
    }
    fazendaDoInsumo.set(insumo.id, insumo.fazendaOrigemId);
    if (idDe.has(chaveDoDePara('supplement_ingredients', insumo.id, 'insumo_fazenda'))) continue;

    const insumoId = gerarId(`supplement_ingredients:${insumo.id}:insumo_fazenda`);
    plano.insumos.push({
      id: insumoId,
      fazendaId,
      nome: nomeLivre(insumo.nome, nomesDeInsumo(fazendaId)),
      custoKg: custoPorKg(insumo.custoUnitario),
    });
    ligar('supplement_ingredients', insumo.id, 'insumo_fazenda', insumoId);
  }

  const linhasPorSuplemento = new Map();
  for (const linha of [...origem.formulas].sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
    const doSuplemento = fazendaDoSuplemento.get(linha.suplementoOrigemId);
    const inclusao = inclusaoDaFormula(linha.inclusaoPct);
    if (!doSuplemento || fazendaDoInsumo.get(linha.insumoOrigemId) !== doSuplemento.fazendaOrigemId || inclusao === null) {
      plano.foraDaImportacao.inclusoesForaDaFormula += 1;
      continue;
    }
    const linhas = linhasPorSuplemento.get(linha.suplementoOrigemId) ?? [];
    linhas.push({ ...linha, inclusao });
    linhasPorSuplemento.set(linha.suplementoOrigemId, linhas);
  }

  for (const suplemento of [...origem.suplementos].sort(ordemDeCriacao)) {
    const linhas = linhasPorSuplemento.get(suplemento.id);
    if (!linhas || idDe.has(chaveDoDePara('supplements', suplemento.id, 'formula'))) continue;
    const { fazendaId } = fazendaDoSuplemento.get(suplemento.id);
    const formulaId = gerarId(`supplements:${suplemento.id}:formula`);
    const versaoId = gerarId(`supplements:${suplemento.id}:formula_versao`);
    plano.formulas.push({
      id: formulaId,
      fazendaId,
      suplementoId: idDe.get(chaveDoDePara('supplements', suplemento.id, 'suplemento')),
    });
    plano.versoesDeFormula.push({
      id: versaoId,
      fazendaId,
      formulaId,
      vigenteDesde: diaDaFazenda(suplemento.criadoEm, destino.fusoPorFazenda[fazendaId]),
      autorId,
    });
    ligar('supplements', suplemento.id, 'formula', formulaId);
    ligar('supplements', suplemento.id, 'formula_versao', versaoId);
    for (const linha of linhas) {
      const ingredienteId = gerarId(`supplement_formulas:${linha.id}:formula_ingrediente`);
      plano.ingredientesDaFormula.push({
        id: ingredienteId,
        fazendaId,
        formulaVersaoId: versaoId,
        insumoId: idDe.get(chaveDoDePara('supplement_ingredients', linha.insumoOrigemId, 'insumo_fazenda')),
        inclusao: linha.inclusao,
      });
      ligar('supplement_formulas', linha.id, 'formula_ingrediente', ingredienteId);
    }
  }

  for (const lote of [...origem.lotes].sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
    if (!lote.suplementoOrigemId || lotesComSuplementoAtual.has(lote.id)) continue;
    const doSuplemento = fazendaDoSuplemento.get(lote.suplementoOrigemId);
    if (!doSuplemento || doSuplemento.fazendaOrigemId !== lote.fazendaOrigemId) continue;
    const categoria = lote.categoriaCodigo ? destino.categorias[lote.categoriaCodigo] : undefined;
    plano.suplementosAtuaisDeLote.push({
      id: gerarId(`lots:${lote.id}:suplemento_atual_lote`),
      fazendaId: doSuplemento.fazendaId,
      loteOrigemId: lote.id,
      loteId: idDe.get(chaveDoDePara('lots', lote.id, 'lote')) ?? null,
      categoriaCodigo: categoria && !categoria.tecnica ? lote.categoriaCodigo : null,
      suplementoId: idDe.get(chaveDoDePara('supplements', lote.suplementoOrigemId, 'suplemento')),
    });
  }

  return plano;
}
