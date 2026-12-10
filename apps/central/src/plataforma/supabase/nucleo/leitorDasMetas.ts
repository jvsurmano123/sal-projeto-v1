import type {
  DadosDaTela,
  DadosDasMetasDaTelaDePlanos,
  IndicadorDeMetaDaTelaDePlanos,
  Leitura,
} from '@central/aplicacao';
import {
  faixasDaLogica,
  falha,
  numeroDaMeta,
  realizadoMensal,
  semaforoDaMeta,
  sucesso,
  sugestaoDaMeta,
  type RealizadoMensal,
} from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { falhaDaPrimeiraResposta } from './auxiliaresDoPbc.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';

const MESES_DO_ANO = 12;
const OPCIONAIS_DISPONIVEIS = [
  { id: 'peso-ao-abate', nome: 'Peso ao abate (kg)' },
  { id: 'idade-ao-abate', nome: 'Idade ao abate (meses)' },
];

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: import('@central/aplicacao').Relogio };

type IndicadorDoPadrao = {
  readonly id: string;
  readonly nome: string;
  readonly unidade: string;
  readonly logica: string;
  readonly grupo: 'nucleo' | 'opcional';
};

type ValorDaMeta = { readonly sugestao: string; readonly acordado: string | null };

type RealizadoDaFazenda = ReadonlyMap<string, ReadonlyArray<number | null>>;

type ContextoDoIndicador = {
  readonly valores: ReadonlyMap<string, ValorDaMeta>;
  readonly realizado: RealizadoDaFazenda;
  readonly mesAtual: number;
};

type EntradaDaMontagem = {
  readonly fazenda: FazendaDasMetas;
  readonly realizado: RealizadoDaFazenda;
  readonly hojeIso: string;
};

function objeto(valor: unknown): Readonly<Record<string, unknown>> | undefined {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return undefined;
  return Object.fromEntries(Object.entries(valor));
}

function lista(valor: unknown): ReadonlyArray<unknown> {
  return Array.isArray(valor) ? valor : [];
}

function texto(registro: Readonly<Record<string, unknown>>, chave: string): string | undefined {
  const valor = registro[chave];
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}

function numeroOuTexto(valor: unknown): string | undefined {
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor.toLocaleString('pt-BR');
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}

function formatar(valor: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function indicadoresDoPadrao(conteudo: unknown): ReadonlyArray<IndicadorDoPadrao> {
  const registro = objeto(conteudo);
  return lista(registro?.['indicadores']).flatMap((item) => {
    const indicador = objeto(item);
    if (indicador === undefined) return [];
    const id = texto(indicador, 'id');
    const nome = texto(indicador, 'nome');
    if (id === undefined || nome === undefined) return [];
    const unidade = texto(indicador, 'unidade') ?? '';
    const logica = texto(indicador, 'logica') ?? '';
    return [{ id, nome, unidade, logica, grupo: indicador['grupo'] === 'opcional' ? 'opcional' : 'nucleo' }];
  });
}

function valoresDaFazenda(conteudo: unknown): ReadonlyMap<string, ValorDaMeta> {
  const registro = objeto(conteudo);
  const valores = lista(registro?.['indicadores']).flatMap((item) => {
    const indicador = objeto(item);
    if (indicador === undefined) return [];
    const id = texto(indicador, 'id');
    const sugestao = numeroOuTexto(indicador['sugestao']);
    if (id === undefined || sugestao === undefined) return [];
    return [[id, { sugestao, acordado: numeroOuTexto(indicador['acordado']) ?? null }] as const];
  });
  return new Map(valores);
}

function ehMesDoAno(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 1 && valor <= MESES_DO_ANO;
}

function seriesDoRealizado(valor: unknown): RealizadoDaFazenda {
  const series = new Map<string, (number | null)[]>();
  for (const bruto of lista(valor)) {
    const registro = objeto(bruto);
    if (registro === undefined) continue;
    const indicador = texto(registro, 'indicador');
    const mes = registro['mes'];
    const num = registro['valor'];
    if (indicador === undefined || !ehMesDoAno(mes) || typeof num !== 'number' || !Number.isFinite(num)) continue;
    const serie = series.get(indicador) ?? new Array<number | null>(MESES_DO_ANO).fill(null);
    serie[mes - 1] = num;
    series.set(indicador, serie);
  }
  return series;
}

function metaSugerida(valor: ValorDaMeta | undefined, realizado: RealizadoMensal): number | null {
  const daFazenda = numeroDaMeta(valor?.sugestao ?? '');
  if (daFazenda !== null) return daFazenda;
  return sugestaoDaMeta({ historico: realizado.serie, referenciaMaxima: null });
}

function textoDaSugestao(valor: ValorDaMeta | undefined, sugerida: number | null): string {
  if (valor !== undefined) return valor.sugestao;
  return sugerida === null ? '—' : formatar(sugerida);
}

function acordoDaMeta(valor: ValorDaMeta | undefined, realizado: RealizadoMensal) {
  const sugerida = metaSugerida(valor, realizado);
  return {
    sugestao: textoDaSugestao(valor, sugerida),
    acordado: valor?.acordado ?? null,
    meta: numeroDaMeta(valor?.acordado ?? '') ?? sugerida,
  };
}

function indicadorDaTela(indicador: IndicadorDoPadrao, contexto: ContextoDoIndicador): IndicadorDeMetaDaTelaDePlanos {
  const valor = contexto.valores.get(indicador.id);
  const realizado = realizadoMensal(contexto.realizado.get(indicador.id) ?? []);
  const acordo = acordoDaMeta(valor, realizado);
  const serie =
    acordo.meta === null
      ? null
      : { meta: acordo.meta, unidade: indicador.unidade, mesAtual: contexto.mesAtual, meses: realizado.serie };
  return {
    id: indicador.id,
    nome: indicador.nome,
    tipo: indicador.grupo === 'nucleo' ? ('núcleo' as const) : ('opcional' as const),
    realizado: realizado.acumulado === null ? 'sem base' : formatar(realizado.acumulado),
    realizadoEstimado: realizado.temBase && realizado.serie.some((mes) => mes === null) ? 'sim' : 'nao',
    sugestao: acordo.sugestao,
    acordado: acordo.acordado,
    situacao: semaforoDaMeta({
      realizado: realizado.acumulado,
      meta: acordo.meta,
      faixas: faixasDaLogica(indicador.logica),
      logica: indicador.logica,
    }),
    serie,
  };
}

type PadraoDasMetas = { readonly numero: number; readonly indicadores: ReadonlyArray<IndicadorDoPadrao> };
type FazendaDasMetas = {
  readonly ano: number;
  readonly publicada: { readonly numero: number; readonly entrada: unknown } | null;
};

async function lerPadrao(cliente: ClienteSupabase) {
  const versao = await cliente
    .from('padrao_versao')
    .select('id, numero')
    .eq('tipo', 'metas')
    .eq('estado', 'publicada')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (versao.error !== null) return falha(falhaDaConsulta(versao.status));
  if (versao.data === null) return sucesso<PadraoDasMetas | null>(null);
  const documento = await cliente
    .from('padrao_documento')
    .select('conteudo')
    .eq('padrao_versao_id', versao.data.id)
    .eq('padrao_tipo', 'metas')
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
  return sucesso<PadraoDasMetas | null>({
    numero: versao.data.numero,
    indicadores: indicadoresDoPadrao(documento.data?.conteudo),
  });
}

async function lerDaFazenda(cliente: ClienteSupabase, fazendaId: string, ano: number) {
  const documento = await cliente
    .from('documento')
    .select('ano, versao_publicada_id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'metas')
    .eq('ano', ano)
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
  const anoDoDocumento = documento.data?.ano ?? ano;
  const versaoId = documento.data?.versao_publicada_id ?? null;
  if (versaoId === null) return sucesso<FazendaDasMetas>({ ano: anoDoDocumento, publicada: null });
  const versao = await cliente.from('documento_versao').select('numero, entrada').eq('id', versaoId).maybeSingle();
  const falhaDasRespostas = falhaDaPrimeiraResposta([versao]);
  if (falhaDasRespostas !== undefined) return falha(falhaDasRespostas);
  return sucesso<FazendaDasMetas>({
    ano: anoDoDocumento,
    publicada: versao.data === null ? null : { numero: versao.data.numero, entrada: versao.data.entrada },
  });
}

async function lerRealizado(cliente: ClienteSupabase, fazendaId: string, ano: number) {
  const resposta = await cliente.rpc('realizado_das_metas', { p_fazenda_id: fazendaId, p_ano: ano });
  if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
  return sucesso(seriesDoRealizado(resposta.data));
}

function descricaoDaBase(padrao: PadraoDasMetas | null, publicada: FazendaDasMetas['publicada']): string {
  if (padrao === null) return 'Sem versão publicada do padrão de metas.';
  const daFazenda =
    publicada === null ? 'nenhuma versão da fazenda publicada' : `versão da fazenda v${String(publicada.numero)}`;
  return `Padrão Máxima de metas v${String(padrao.numero)} · ${daFazenda}`;
}

function montarMetas(padrao: PadraoDasMetas | null, { fazenda, realizado, hojeIso }: EntradaDaMontagem) {
  const valores = valoresDaFazenda(fazenda.publicada?.entrada);
  const indicadores = padrao?.indicadores ?? [];
  const anoRealizado = fazenda.ano - 1;
  const mesAtual = anoRealizado < Number(hojeIso.slice(0, 4)) ? MESES_DO_ANO : Number(hojeIso.slice(5, 7));
  const contexto: ContextoDoIndicador = { valores, realizado, mesAtual };
  return {
    titulo: `Metas ${String(fazenda.ano)}`,
    estado: fazenda.publicada === null ? 'Sem metas do ano' : valores.size === 0 ? 'Sugestão enviada' : 'Acordada',
    descricao: descricaoDaBase(padrao, fazenda.publicada),
    anoRealizado,
    anoAcordado: fazenda.ano,
    faixas: faixasDaLogica(indicadores[0]?.logica ?? ''),
    observacao:
      'Faixas do semáforo vêm do Padrão Máxima (D-151, D-154). Mês sem pesagem, morte ou fechamento fica sem base.',
    indicadores: indicadores.map((indicador) => indicadorDaTela(indicador, contexto)),
    opcionaisDisponiveis: OPCIONAIS_DISPONIVEIS,
  };
}

export function criarLeitorDasMetas({ cliente, relogio }: Dependencias) {
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDasMetasDaTelaDePlanos>> => {
    const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
    const [padrao, fazenda] = await Promise.all([
      lerPadrao(cliente),
      lerDaFazenda(cliente, fazendaId, Number(hojeIso.slice(0, 4))),
    ]);
    if (!padrao.ok) return padrao;
    if (!fazenda.ok) return fazenda;
    const doRealizado = await lerRealizado(cliente, fazendaId, fazenda.valor.ano - 1);
    if (!doRealizado.ok) return doRealizado;
    const entrada = { fazenda: fazenda.valor, realizado: doRealizado.valor, hojeIso };
    return sucesso({ origem: 'real', conteudo: montarMetas(padrao.valor, entrada) });
  };
}
