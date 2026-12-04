import type {
  DadosDaTela,
  DadosDoPlanoTaticoDaTelaDePlanos,
  EntradaDaTelaDePlanos,
  Leitura,
  MesDoCronogramaDaTelaDePlanos,
  SistemaDaTelaDePlanos,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEM_ENTRADAS: Readonly<Record<string, number>> = {};

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: import('@central/aplicacao').Relogio };

type LinhaDoDocumento = {
  readonly id: string;
  readonly versao_publicada_id: string | null;
};

function objeto(valor: unknown): Readonly<Record<string, unknown>> | undefined {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return undefined;
  return Object.fromEntries(Object.entries(valor));
}

function lista(valor: unknown): ReadonlyArray<unknown> {
  return Array.isArray(valor) ? valor : [];
}

function textoDo(registro: Readonly<Record<string, unknown>>, chave: string): string | undefined {
  const valor = registro[chave];
  return typeof valor === 'string' ? valor : undefined;
}

function numeroDo(registro: Readonly<Record<string, unknown>>, chave: string): number | undefined {
  const valor = registro[chave];
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

function sistemasDe(valor: unknown): ReadonlyArray<SistemaDaTelaDePlanos> {
  return lista(valor).flatMap((item) => {
    const registro = objeto(item);
    const id = registro === undefined ? undefined : textoDo(registro, 'id');
    const nome = registro === undefined ? undefined : textoDo(registro, 'nome');
    if (registro === undefined || id === undefined || nome === undefined) return [];
    return [
      {
        id,
        nome,
        diasPadrao: numeroDo(registro, 'diasPadrao') ?? null,
        capacidade: numeroDo(registro, 'capacidade') ?? null,
        ativo: registro['ativo'] === false ? 'nao' : 'sim',
      },
    ];
  });
}

type DadosDaEntrada = {
  readonly id: string;
  readonly data: string;
  readonly sistemaId: string;
  readonly cabecas: number;
  readonly dias: number;
  readonly situacao: 'planejada' | 'realizada' | 'cancelada';
};

function situacaoDaEntrada(valor: string | undefined): DadosDaEntrada['situacao'] | undefined {
  return valor === 'planejada' || valor === 'realizada' || valor === 'cancelada' ? valor : undefined;
}

function dadosDaEntrada(registro: Readonly<Record<string, unknown>>): DadosDaEntrada | undefined {
  const id = textoDo(registro, 'id');
  const data = textoDo(registro, 'data');
  const sistemaId = textoDo(registro, 'sistemaId');
  const cabecas = numeroDo(registro, 'cabecas');
  const dias = numeroDo(registro, 'dias');
  const situacao = situacaoDaEntrada(textoDo(registro, 'situacao'));
  if (id === undefined || data === undefined || sistemaId === undefined || cabecas === undefined || dias === undefined)
    return undefined;
  if (situacao === undefined) return undefined;
  return { id, data, sistemaId, cabecas, dias, situacao };
}

function entradaDoRegistro(registro: Readonly<Record<string, unknown>>): EntradaDaTelaDePlanos | undefined {
  const entrada = dadosDaEntrada(registro);
  if (entrada === undefined) return undefined;
  return {
    ...entrada,
    saida: textoDo(registro, 'saida') ?? entrada.data,
    cabecasReais: numeroDo(registro, 'cabecasReais') ?? null,
  };
}

function entradasDe(valor: unknown): ReadonlyArray<EntradaDaTelaDePlanos> {
  return lista(valor).flatMap((item) => {
    const registro = objeto(item);
    const entrada = registro === undefined ? undefined : entradaDoRegistro(registro);
    return entrada === undefined ? [] : [entrada];
  });
}

function contagem(valor: unknown): Readonly<Record<string, number>> {
  const registro = objeto(valor);
  if (registro === undefined) return SEM_ENTRADAS;
  return Object.fromEntries(
    Object.entries(registro).flatMap(([chave, quantidade]) =>
      typeof quantidade === 'number' && Number.isFinite(quantidade) ? [[chave, quantidade]] : [],
    ),
  );
}

function mesesDe(valor: unknown): ReadonlyArray<MesDoCronogramaDaTelaDePlanos> {
  const vazio = MESES_CURTOS.map((mes) => ({
    mes,
    entram: SEM_ENTRADAS,
    emTerminacao: 0,
    saem: SEM_ENTRADAS,
    realizado: null,
    emAndamento: 'nao' as const,
  }));
  const convertidos = lista(valor).flatMap((item) => {
    const registro = objeto(item);
    const mes = registro === undefined ? undefined : textoDo(registro, 'mes');
    if (registro === undefined || mes === undefined) return [];
    return [
      {
        mes,
        entram: contagem(registro['entram']),
        emTerminacao: numeroDo(registro, 'emTerminacao') ?? 0,
        saem: contagem(registro['saem']),
        realizado: registro['realizado'] === null ? null : contagem(registro['realizado']),
        emAndamento: registro['emAndamento'] === true ? ('sim' as const) : ('nao' as const),
      },
    ];
  });
  return convertidos.length === 12 ? convertidos : vazio.map((mes, indice) => convertidos[indice] ?? mes);
}

function vazio(ano: number): DadosDoPlanoTaticoDaTelaDePlanos {
  return {
    titulo: `Plano Tático ${String(ano)}`,
    versaoPublicada: 0,
    alteracoes: 0,
    detalheDaBase: 'sem versão publicada',
    editando: '',
    periodo: String(ano),
    capacidadeDoConfinamento: 0,
    sistemaDoConfinamento: '',
    versoes: [],
    sistemas: [],
    entradas: [],
    meses: mesesDe([]),
  };
}

function doConteudo(conteudo: unknown, ano: number, versao: number): DadosDoPlanoTaticoDaTelaDePlanos {
  const registro = objeto(conteudo);
  if (registro === undefined) return { ...vazio(ano), versaoPublicada: versao };
  return {
    ...vazio(ano),
    versaoPublicada: versao,
    detalheDaBase: `conteúdo da versão ${String(versao)}`,
    periodo: textoDo(registro, 'periodo') ?? String(ano),
    capacidadeDoConfinamento: numeroDo(registro, 'capacidadeDoConfinamento') ?? 0,
    sistemaDoConfinamento: textoDo(registro, 'sistemaDoConfinamento') ?? '',
    sistemas: sistemasDe(registro['sistemas']),
    entradas: entradasDe(registro['entradas']),
    meses: mesesDe(registro['meses']),
  };
}

export function criarLeitorDoPlanoTatico({ cliente, relogio }: Dependencias) {
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoPlanoTaticoDaTelaDePlanos>> => {
    const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
    const ano = Number(hojeIso.slice(0, 4));
    const lido = await cliente
      .from('documento')
      .select('id, versao_publicada_id')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'plano_tatico')
      .eq('ano', ano)
      .order('criado_em', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lido.error !== null) return falha(falhaDaConsulta(lido.status));
    if (lido.data === null) return sucesso({ origem: 'real', conteudo: vazio(ano) });
    const documento: LinhaDoDocumento = lido.data;
    if (documento.versao_publicada_id === null) return sucesso({ origem: 'real', conteudo: vazio(ano) });
    const publicada = await cliente
      .from('documento_versao')
      .select('numero, entrada')
      .eq('id', documento.versao_publicada_id)
      .maybeSingle();
    if (publicada.error !== null) return falha(falhaDaConsulta(publicada.status));
    if (publicada.data === null) return sucesso({ origem: 'real', conteudo: vazio(ano) });
    return sucesso({ origem: 'real', conteudo: doConteudo(publicada.data.entrada, ano, publicada.data.numero) });
  };
}
