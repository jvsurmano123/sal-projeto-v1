import type { FormulaLida, RepositorioDasFormulas } from '../nutricao/formulas.ts';

export type CenarioDoContratoDasFormulas = {
  readonly fazendaId: string;
  readonly insumoIds: ReadonlyArray<string>;
  readonly loteIds: ReadonlyArray<string>;
  readonly loteIdsNovos: ReadonlyArray<string>;
  readonly suplementoUsadoEmPan: string;
};

export type CasoDoContratoDasFormulas = { readonly nome: string; readonly verificar: () => Promise<void> };

const PARES_DE_INGREDIENTES = 2;
const SUFIXO_DE_CONTRATO = ' contrato';
const SEGUNDA_VERSAO = 2;

function falhar(mensagem: string): never {
  throw new Error(`Contrato das fórmulas: ${mensagem}`);
}

function meioEMeio(insumoIds: ReadonlyArray<string>) {
  return insumoIds.slice(0, PARES_DE_INGREDIENTES).map((insumoFazendaId) => ({ insumoFazendaId, inclusao: 0.5 }));
}

async function buscar(repositorio: RepositorioDasFormulas, fazendaId: string, suplementoId: string) {
  const lidas = await repositorio.ler(fazendaId);
  const formula = lidas.ok ? lidas.valor.find((candidata) => candidata.suplementoId === suplementoId) : undefined;
  return formula;
}

function exigirFormula(formula: FormulaLida | undefined): FormulaLida {
  return formula ?? falhar('a fórmula gravada não voltou na leitura');
}

async function verificarCriacao(
  criar: () => Promise<RepositorioDasFormulas>,
  cenario: CenarioDoContratoDasFormulas,
): Promise<void> {
  const repositorio = await criar();
  const gravada = await repositorio.criar({
    fazendaId: cenario.fazendaId,
    suplemento: { nome: `Mineral do${SUFIXO_DE_CONTRATO}`, tipo: 'mineral', consumoReferenciaGramas: 90 },
    ingredientes: meioEMeio(cenario.insumoIds),
    lotes: cenario.loteIds,
    versaoEsperada: 1,
  });
  if (!gravada.ok) falhar('a criação da fórmula falhou');
  if (gravada.valor.versao !== 1) falhar('a primeira versão não é a 1');
  const lida = exigirFormula(await buscar(repositorio, cenario.fazendaId, gravada.valor.suplementoId));
  if (lida.lotes.join(',') !== cenario.loteIds.join(',')) falhar('os lotes escolhidos não voltaram');
  if ((lida.versoes.at(-1)?.ingredientes.length ?? 0) !== PARES_DE_INGREDIENTES)
    falhar('os ingredientes da v1 não voltaram');
}

async function verificarVersaoForaDeOrdem(
  criar: () => Promise<RepositorioDasFormulas>,
  cenario: CenarioDoContratoDasFormulas,
): Promise<void> {
  const repositorio = await criar();
  const gravada = await repositorio.criar({
    fazendaId: cenario.fazendaId,
    suplemento: { nome: `Proteinado do${SUFIXO_DE_CONTRATO}`, tipo: 'proteinado', consumoReferenciaGramas: 300 },
    ingredientes: meioEMeio(cenario.insumoIds),
    lotes: cenario.loteIds,
    versaoEsperada: 1,
  });
  if (!gravada.ok) falhar('a criação da fórmula falhou');
  const conflito = await repositorio.salvarVersao({
    fazendaId: cenario.fazendaId,
    suplementoId: gravada.valor.suplementoId,
    ingredientes: meioEMeio(cenario.insumoIds),
    motivo: 'manual',
    versaoEsperada: 7,
  });
  if (conflito.ok || conflito.erro.codigo !== 'versao_fora_de_ordem') falhar('a versão fora de ordem foi aceita');
}

async function verificarNovaVersao(
  criar: () => Promise<RepositorioDasFormulas>,
  cenario: CenarioDoContratoDasFormulas,
): Promise<void> {
  const repositorio = await criar();
  const gravada = await repositorio.criar({
    fazendaId: cenario.fazendaId,
    suplemento: { nome: `Energético do${SUFIXO_DE_CONTRATO}`, tipo: 'energetico', consumoReferenciaGramas: 500 },
    ingredientes: meioEMeio(cenario.insumoIds),
    lotes: cenario.loteIds,
    versaoEsperada: 1,
  });
  if (!gravada.ok) falhar('a criação da fórmula falhou');
  const segunda = await repositorio.salvarVersao({
    fazendaId: cenario.fazendaId,
    suplementoId: gravada.valor.suplementoId,
    ingredientes: cenario.insumoIds.slice(0, 1).map((insumoFazendaId) => ({ insumoFazendaId, inclusao: 1 })),
    motivo: 'ajuste_fechamento',
    versaoEsperada: SEGUNDA_VERSAO,
  });
  if (!segunda.ok || segunda.valor.versao !== SEGUNDA_VERSAO) falhar('a segunda versão não foi gravada');
  const lida = exigirFormula(await buscar(repositorio, cenario.fazendaId, gravada.valor.suplementoId));
  if (lida.versoes.length !== PARES_DE_INGREDIENTES) falhar('a v1 saiu do histórico');
  if (lida.versoes.at(-1)?.motivo !== 'ajuste_fechamento') falhar('o motivo da v2 não foi gravado');
}

async function verificarEscolhaDeLotes(
  criar: () => Promise<RepositorioDasFormulas>,
  cenario: CenarioDoContratoDasFormulas,
): Promise<void> {
  const repositorio = await criar();
  const gravada = await repositorio.criar({
    fazendaId: cenario.fazendaId,
    suplemento: { nome: `Ração do${SUFIXO_DE_CONTRATO}`, tipo: 'racao', consumoReferenciaGramas: 900 },
    ingredientes: meioEMeio(cenario.insumoIds),
    lotes: cenario.loteIds,
    versaoEsperada: 1,
  });
  if (!gravada.ok) falhar('a criação da fórmula falhou');
  const escolhidos = await repositorio.escolherLotes({
    fazendaId: cenario.fazendaId,
    suplementoId: gravada.valor.suplementoId,
    lotes: cenario.loteIdsNovos,
  });
  if (!escolhidos.ok) falhar('a escolha de lotes falhou');
  const lida = exigirFormula(await buscar(repositorio, cenario.fazendaId, gravada.valor.suplementoId));
  if (lida.lotes.join(',') !== cenario.loteIdsNovos.join(',')) falhar('os lotes não foram trocados');
}

async function verificarExclusao(
  criar: () => Promise<RepositorioDasFormulas>,
  cenario: CenarioDoContratoDasFormulas,
): Promise<void> {
  const repositorio = await criar();
  const excluida = await repositorio.excluir({
    fazendaId: cenario.fazendaId,
    suplementoId: cenario.suplementoUsadoEmPan,
  });
  if (excluida.ok || excluida.erro.codigo !== 'suplemento_usado_em_pan_publicado') {
    falhar('a exclusão do suplemento de PAN publicado foi aceita');
  }
}

export function casosDoContratoDoRepositorioDasFormulas(
  criar: () => Promise<RepositorioDasFormulas>,
  cenario: CenarioDoContratoDasFormulas,
): ReadonlyArray<CasoDoContratoDasFormulas> {
  return [
    { nome: 'criar grava a v1 com ingredientes e lotes', verificar: () => verificarCriacao(criar, cenario) },
    { nome: 'salvarVersao recusa a versão fora de ordem', verificar: () => verificarVersaoForaDeOrdem(criar, cenario) },
    { nome: 'salvarVersao grava a v2 e mantém o histórico', verificar: () => verificarNovaVersao(criar, cenario) },
    { nome: 'escolherLotes troca os lotes da fórmula', verificar: () => verificarEscolhaDeLotes(criar, cenario) },
    { nome: 'excluir recusa o suplemento de PAN publicado', verificar: () => verificarExclusao(criar, cenario) },
  ];
}
