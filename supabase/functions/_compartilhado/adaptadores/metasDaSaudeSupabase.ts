import type { FalhaDeConexao } from '@central/aplicacao';
import {
  falha,
  indicadoresDaSaude,
  numeroDaMeta,
  sucesso,
  type DiaDaFazenda,
  type IndicadorDeMetaParaSaude,
  type IndicadorRealizado,
  type Resultado,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const MESES_DO_ANO = 12;
const INDICADORES_SO_COM_MES_DE_OCORRENCIA = new Set(['mortalidade']);
const TAMANHO_DO_ANO = 4;
const INICIO_DO_MES = 5;
const FIM_DO_MES = 7;

type Registro = Readonly<Record<string, unknown>>;

function registro(valor: unknown): Registro | undefined {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return undefined;
  return Object.fromEntries(Object.entries(valor));
}

function itens(valor: unknown, chave: string): ReadonlyArray<Registro> {
  const lista = registro(valor)?.[chave];
  if (!Array.isArray(lista)) return [];
  return lista.flatMap((item: unknown): ReadonlyArray<Registro> => {
    const lido = registro(item);
    return lido === undefined ? [] : [lido];
  });
}

function texto(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}

function numero(valor: unknown): number | null {
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor;
  return typeof valor === 'string' ? numeroDaMeta(valor.replace(/[^\d,.-]/g, '')) : null;
}

export function metasPublicadas(entrada: unknown): ReadonlyMap<string, number> {
  return new Map(
    itens(entrada, 'indicadores').flatMap((indicador) => {
      const id = texto(indicador['id']);
      const meta = numero(indicador['acordado']) ?? numero(indicador['sugestao']);
      return id === undefined || meta === null ? [] : [[id, meta] as const];
    }),
  );
}

function comMesesSemOcorrencia(
  indicador: string,
  serie: ReadonlyArray<number | null>,
  mesAtual: number,
): ReadonlyArray<number | null> {
  if (!INDICADORES_SO_COM_MES_DE_OCORRENCIA.has(indicador)) return serie;
  return serie.map((valor, indice) => (valor === null && indice < mesAtual ? 0 : valor));
}

export function seriesDoRealizado(
  linhas: ReadonlyArray<{ readonly indicador: string; readonly mes: number; readonly valor: number }>,
  mesAtual: number,
): ReadonlyMap<string, ReadonlyArray<number | null>> {
  const series = new Map<string, (number | null)[]>();
  for (const { indicador, mes, valor } of linhas) {
    if (!Number.isInteger(mes) || mes < 1 || mes > MESES_DO_ANO || !Number.isFinite(valor)) continue;
    const serie = series.get(indicador) ?? new Array<number | null>(MESES_DO_ANO).fill(null);
    serie[mes - 1] = valor;
    series.set(indicador, serie);
  }
  return new Map(
    [...series].map(([indicador, serie]) => [indicador, comMesesSemOcorrencia(indicador, serie, mesAtual)]),
  );
}

export function indicadoresDasMetas(
  padrao: unknown,
  metas: ReadonlyMap<string, number>,
  realizado: ReadonlyMap<string, ReadonlyArray<number | null>>,
): ReadonlyArray<IndicadorRealizado> {
  const indicadores = itens(padrao, 'indicadores').flatMap((indicador): ReadonlyArray<IndicadorDeMetaParaSaude> => {
    const id = texto(indicador['id']);
    if (id === undefined) return [];
    return [
      { id, logica: texto(indicador['logica']) ?? '', meta: metas.get(id) ?? null, realizado: realizado.get(id) ?? [] },
    ];
  });
  return indicadoresDaSaude(indicadores);
}

async function lerPadraoDasMetas(cliente: ClienteDoServidor) {
  const versao = await cliente.from('padrao_versao_vigente').select('id').eq('tipo', 'metas').maybeSingle();
  if (versao.error !== null) return falha(falhaDoSupabase(versao.status));
  if (versao.data === null) return sucesso<unknown>(null);
  const documento = await cliente
    .from('padrao_documento')
    .select('conteudo')
    .eq('padrao_versao_id', versao.data.id)
    .eq('padrao_tipo', 'metas')
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDoSupabase(documento.status));
  return sucesso<unknown>(documento.data?.conteudo ?? null);
}

async function lerMetasDaFazenda(cliente: ClienteDoServidor, fazendaId: string, ano: number) {
  const documento = await cliente
    .from('documento')
    .select('versao_publicada_id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'metas')
    .eq('ano', ano)
    .not('versao_publicada_id', 'is', null)
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDoSupabase(documento.status));
  const versaoId = documento.data?.versao_publicada_id ?? null;
  if (versaoId === null) return sucesso(metasPublicadas(null));
  const versao = await cliente.from('documento_versao').select('entrada').eq('id', versaoId).maybeSingle();
  if (versao.error !== null) return falha(falhaDoSupabase(versao.status));
  return sucesso(metasPublicadas(versao.data?.entrada));
}

type PeriodoDoRealizado = { readonly ano: number; readonly mesAtual: number };

async function lerRealizado(cliente: ClienteDoServidor, fazendaId: string, { ano, mesAtual }: PeriodoDoRealizado) {
  const { data, error, status } = await cliente.rpc('realizado_das_metas', { p_fazenda_id: fazendaId, p_ano: ano });
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(seriesDoRealizado(data, mesAtual));
}

export async function lerIndicadoresDaSaude(
  cliente: ClienteDoServidor,
  fazendaId: string,
  hoje: DiaDaFazenda,
): Promise<Resultado<ReadonlyArray<IndicadorRealizado>, FalhaDeConexao>> {
  const ano = Number(hoje.slice(0, TAMANHO_DO_ANO));
  const mesAtual = Number(hoje.slice(INICIO_DO_MES, FIM_DO_MES));
  const [padrao, metas, realizado] = await Promise.all([
    lerPadraoDasMetas(cliente),
    lerMetasDaFazenda(cliente, fazendaId, ano),
    lerRealizado(cliente, fazendaId, { ano, mesAtual }),
  ]);
  if (!padrao.ok) return padrao;
  if (!metas.ok) return metas;
  if (!realizado.ok) return realizado;
  if (metas.valor.size === 0) return sucesso([]);
  return sucesso(indicadoresDasMetas(padrao.valor, metas.valor, realizado.valor));
}
