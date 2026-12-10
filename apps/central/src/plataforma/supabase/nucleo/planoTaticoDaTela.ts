import type {
  CategoriaDoPlanoDaTelaDePlanos,
  DadosDoPlanoTaticoDaTelaDePlanos,
  EntradaDaTelaDePlanos,
  MesDoCronogramaDaTelaDePlanos,
  SistemaDaTelaDePlanos,
} from '@central/aplicacao';
import { entradasComRealizado, type EntradaDoPlanoTatico } from '@central/dominio';

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEM_ENTRADAS: Readonly<Record<string, number>> = {};

export type LinhaDaVersaoDoPlano = {
  readonly id: string;
  readonly numero: number;
  readonly estado: string;
  readonly vigente_desde: string | null;
  readonly entrada: unknown;
};

export type GiroDoPlano = { readonly data: string; readonly cabecas: number };

export type EntradaDaMontagemDoPlano = {
  readonly ano: number;
  readonly revisao: number;
  readonly categorias: ReadonlyArray<CategoriaDoPlanoDaTelaDePlanos>;
  readonly versions: ReadonlyArray<LinhaDaVersaoDoPlano>;
  readonly giros: ReadonlyArray<GiroDoPlano>;
  readonly publicada: LinhaDaVersaoDoPlano | undefined;
  readonly conteudo: unknown;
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

function situacaoDaEntrada(valor: string | undefined): EntradaDoPlanoTatico['situacao'] | undefined {
  return valor === 'planejada' || valor === 'realizada' || valor === 'cancelada' ? valor : undefined;
}

function opcionaisDoRegistro(registro: Readonly<Record<string, unknown>>) {
  return {
    categoriaId: textoDo(registro, 'categoriaId') ?? null,
    cabecasReais: numeroDo(registro, 'cabecasReais') ?? null,
    pesoMedioKg: numeroDo(registro, 'pesoMedioKg') ?? null,
  };
}

function entradaDoRegistro(registro: Readonly<Record<string, unknown>>): EntradaDaTelaDePlanos | undefined {
  const id = textoDo(registro, 'id');
  const data = textoDo(registro, 'data');
  const sistemaId = textoDo(registro, 'sistemaId');
  const cabecas = numeroDo(registro, 'cabecas');
  const dias = numeroDo(registro, 'dias');
  const situacao = situacaoDaEntrada(textoDo(registro, 'situacao'));
  if (id === undefined || data === undefined || sistemaId === undefined || cabecas === undefined || dias === undefined)
    return undefined;
  if (situacao === undefined) return undefined;
  return {
    id,
    data,
    sistemaId,
    cabecas,
    dias,
    saida: textoDo(registro, 'saida') ?? data,
    situacao,
    ...opcionaisDoRegistro(registro),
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

function dataBrasileira(iso: string) {
  const [ano = '', mes = '', dia = ''] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

function versoesDe(versoes: ReadonlyArray<LinhaDaVersaoDoPlano>) {
  return [...versoes]
    .filter((versao) => versao.estado === 'publicada')
    .sort((a, b) => b.numero - a.numero)
    .map((versao) => ({
      versao: versao.numero,
      nota: versao.vigente_desde === null ? 'Publicada' : `Vigente desde ${dataBrasileira(versao.vigente_desde)}`,
    }));
}

function isoDoDia(data: string): string {
  const partes = data.trim().split('/');
  if (partes.length !== 3) return data.slice(0, 10);
  const [dia = '', mes = '', ano = ''] = partes;
  const anoCompleto = ano.length === 2 ? `20${ano}` : ano;
  return `${anoCompleto}-${mes}-${dia}`;
}

function comRealizado(
  entradas: ReadonlyArray<EntradaDaTelaDePlanos>,
  giros: ReadonlyArray<GiroDoPlano>,
  sistemaDoConfinamento: string,
) {
  const sistemaId = sistemaDoConfinamento === '' ? 'confinamento' : sistemaDoConfinamento;
  const lotes = giros.map((giro) => ({ sistemaId, data: giro.data, cabecas: giro.cabecas }));
  const base = entradas.map((entrada) => ({ ...entrada, data: isoDoDia(entrada.data) }));
  const realizadas = entradasComRealizado(base, lotes);
  return entradas.map((entrada, indice) => {
    const realizada = realizadas[indice];
    return realizada === undefined
      ? entrada
      : { ...entrada, situacao: realizada.situacao, cabecasReais: realizada.cabecasReais };
  });
}

export function planoVazioDaTela(
  ano: number,
  categorias: ReadonlyArray<CategoriaDoPlanoDaTelaDePlanos>,
): DadosDoPlanoTaticoDaTelaDePlanos {
  return {
    titulo: `Plano Tático ${String(ano)}`,
    ano,
    revisao: 0,
    versaoPublicada: 0,
    alteracoes: 0,
    detalheDaBase: 'sem versão publicada',
    editando: '',
    periodo: String(ano),
    capacidadeDoConfinamento: 0,
    sistemaDoConfinamento: '',
    versoes: [],
    categorias,
    sistemas: [],
    entradas: [],
    meses: mesesDe([]),
  };
}

export function montarPlanoTaticoDaTela({
  ano,
  revisao,
  categorias,
  versions,
  giros,
  publicada,
  conteudo,
}: EntradaDaMontagemDoPlano): DadosDoPlanoTaticoDaTelaDePlanos {
  const registro = objeto(conteudo);
  const base = planoVazioDaTela(ano, categorias);
  if (registro === undefined) return { ...base, revisao, versaoPublicada: publicada?.numero ?? 0 };
  const sistemaDoConfinamento = textoDo(registro, 'sistemaDoConfinamento') ?? '';
  return {
    ...base,
    revisao,
    versaoPublicada: publicada?.numero ?? 0,
    detalheDaBase: publicada === undefined ? 'rascunho' : `conteúdo da versão ${String(publicada.numero)}`,
    periodo: textoDo(registro, 'periodo') ?? String(ano),
    capacidadeDoConfinamento: numeroDo(registro, 'capacidadeDoConfinamento') ?? 0,
    sistemaDoConfinamento,
    versoes: versoesDe(versions),
    sistemas: sistemasDe(registro['sistemas']),
    entradas: comRealizado(entradasDe(registro['entradas']), giros, sistemaDoConfinamento),
    meses: mesesDe(registro['meses']),
  };
}
