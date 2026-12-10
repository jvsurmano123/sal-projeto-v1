import type {
  DadosDaTela,
  DadosDasMetasDaTelaDePlanos,
  IndicadorDeMetaDaTelaDePlanos,
  Leitura,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { falhaDaPrimeiraResposta } from './auxiliaresDoPbc.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';

const FAIXAS = { ok: 95, atencao: 80 };
const OPCIONAIS_DISPONIVEIS = [
  { id: 'peso-ao-abate', nome: 'Peso ao abate (kg)' },
  { id: 'idade-ao-abate', nome: 'Idade ao abate (meses)' },
];

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: import('@central/aplicacao').Relogio };

type IndicadorDoPadrao = {
  readonly id: string;
  readonly nome: string;
  readonly grupo: 'nucleo' | 'opcional';
};

type ValorDaMeta = { readonly sugestao: string; readonly acordado: string | null };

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

function indicadoresDoPadrao(conteudo: unknown): ReadonlyArray<IndicadorDoPadrao> {
  const registro = objeto(conteudo);
  return lista(registro?.['indicadores']).flatMap((item) => {
    const indicador = objeto(item);
    if (indicador === undefined) return [];
    const id = texto(indicador, 'id');
    const nome = texto(indicador, 'nome');
    if (id === undefined || nome === undefined) return [];
    return [{ id, nome, grupo: indicador['grupo'] === 'opcional' ? 'opcional' : 'nucleo' }];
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

function indicadorDaTela(
  indicador: IndicadorDoPadrao,
  valores: ReadonlyMap<string, ValorDaMeta>,
): IndicadorDeMetaDaTelaDePlanos {
  const valor = valores.get(indicador.id);
  return {
    id: indicador.id,
    nome: indicador.nome,
    tipo: indicador.grupo === 'nucleo' ? ('núcleo' as const) : ('opcional' as const),
    realizado: 'sem pesagem',
    realizadoEstimado: 'nao',
    sugestao: valor?.sugestao ?? '—',
    acordado: valor?.acordado ?? null,
    situacao: { estado: 'estimated', palavra: 'Sem base para o semáforo' },
    serie: null,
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

function descricaoDaBase(padrao: PadraoDasMetas | null, publicada: FazendaDasMetas['publicada']): string {
  if (padrao === null) return 'Sem versão publicada do padrão de metas.';
  const daFazenda =
    publicada === null ? 'nenhuma versão da fazenda publicada' : `versão da fazenda v${String(publicada.numero)}`;
  return `Padrão Máxima de metas v${String(padrao.numero)} · ${daFazenda}`;
}

function montarMetas(padrao: PadraoDasMetas | null, fazenda: FazendaDasMetas): DadosDasMetasDaTelaDePlanos {
  const valores = valoresDaFazenda(fazenda.publicada?.entrada);
  return {
    titulo: `Metas ${String(fazenda.ano)}`,
    estado: fazenda.publicada === null ? 'Sem metas do ano' : valores.size === 0 ? 'Sugestão enviada' : 'Acordada',
    descricao: descricaoDaBase(padrao, fazenda.publicada),
    anoRealizado: fazenda.ano - 1,
    anoAcordado: fazenda.ano,
    faixas: FAIXAS,
    observacao:
      'Faixas do semáforo vêm do Padrão Máxima (D-151, D-154). Sem pesagem ou fechamento no período, o realizado fica marcado como sem base.',
    indicadores: (padrao?.indicadores ?? []).map((indicador) => indicadorDaTela(indicador, valores)),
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
    return sucesso({ origem: 'real', conteudo: montarMetas(padrao.valor, fazenda.valor) });
  };
}
