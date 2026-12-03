import type {
  EpocaDoMes,
  LinhaDeNucleo,
  NucleoDaRegiaoDeExemplo,
} from '../../funcionalidades/gestao-regional/portas.ts';
import {
  atribuicoesVigentes,
  clientesVisiveis,
  nomeDaRegiao,
  nomeDoUsuario,
  type LinhasDaRegiao,
} from './regiaoDaGestao.ts';

export type LinhasDoNucleo = {
  readonly fazendas: ReadonlyArray<{
    readonly id: string;
    readonly cliente_id: string;
    readonly regiao_id: string | null;
  }>;
  readonly documentos: ReadonlyArray<{
    readonly fazenda_id: string;
    readonly ano: number | null;
    readonly versao_publicada_id: string | null;
  }>;
  readonly itens: ReadonlyArray<{
    readonly documento_versao_id: string;
    readonly categoria_id: string;
    readonly mes: number;
    readonly g_cab_dia: number | null;
    readonly suplemento_id: string | null;
  }>;
  readonly rebanho: ReadonlyArray<{
    readonly documento_versao_id: string;
    readonly categoria_id: string;
    readonly mes: number;
    readonly cabecas: number;
  }>;
  readonly suplementos: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
};

type Consumo = {
  readonly fazendaId: string;
  readonly clienteId: string;
  readonly suplemento: string;
  readonly toneladas: ReadonlyArray<number>;
};

const MESES_DA_JANELA = 12;
const GRAMAS_POR_TONELADA = 1_000_000;
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const PRIMEIRO_MES_DA_SECA = 5;
const ULTIMO_MES_DA_SECA = 10;

type MesDaJanela = { readonly ano: number; readonly mes: number };

function mesesDaJanela(hoje: string): ReadonlyArray<MesDaJanela> {
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  return Array.from({ length: MESES_DA_JANELA }, (_, passo) => ({
    ano: ano + Math.floor((mes - 1 + passo) / MESES_DA_JANELA),
    mes: ((mes - 1 + passo) % MESES_DA_JANELA) + 1,
  }));
}

function diasNoMes({ ano, mes }: MesDaJanela) {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

function epocaDe(mes: number): EpocaDoMes {
  return mes >= PRIMEIRO_MES_DA_SECA && mes <= ULTIMO_MES_DA_SECA ? 'seca' : 'aguas';
}

function arredondar(valor: number) {
  return Math.round(valor * 10) / 10;
}

function versaoDaFazenda(nucleo: LinhasDoNucleo, fazendaId: string) {
  return (
    nucleo.documentos
      .filter(({ fazenda_id, versao_publicada_id }) => fazenda_id === fazendaId && versao_publicada_id !== null)
      .toSorted((a, b) => (b.ano ?? 0) - (a.ano ?? 0))[0]?.versao_publicada_id ?? null
  );
}

type ItemDoPan = LinhasDoNucleo['itens'][number];
type PlanoDaFazenda = { readonly fazenda: LinhasDoNucleo['fazendas'][number]; readonly versaoId: string };

function toneladasDoItem(nucleo: LinhasDoNucleo, item: ItemDoPan, janela: ReadonlyArray<MesDaJanela>) {
  const cabecas =
    nucleo.rebanho.find(
      (linha) =>
        linha.documento_versao_id === item.documento_versao_id &&
        linha.categoria_id === item.categoria_id &&
        linha.mes === item.mes,
    )?.cabecas ?? 0;
  return janela.map((mesDaJanela) =>
    mesDaJanela.mes === item.mes ? ((item.g_cab_dia ?? 0) * cabecas * diasNoMes(mesDaJanela)) / GRAMAS_POR_TONELADA : 0,
  );
}

function consumosDaVersao(
  nucleo: LinhasDoNucleo,
  { fazenda, versaoId }: PlanoDaFazenda,
  janela: ReadonlyArray<MesDaJanela>,
): ReadonlyArray<Consumo> {
  const porSuplemento = new Map<string, ReadonlyArray<number>>();
  const itens = nucleo.itens.filter(
    (item) => item.documento_versao_id === versaoId && item.g_cab_dia !== null && item.suplemento_id !== null,
  );
  for (const item of itens) {
    const nome = nucleo.suplementos.find(({ id }) => id === item.suplemento_id)?.nome ?? 'Suplemento sem nome';
    const antes = porSuplemento.get(nome) ?? [];
    const doItem = toneladasDoItem(nucleo, item, janela);
    porSuplemento.set(
      nome,
      doItem.map((toneladas, posicao) => toneladas + (antes[posicao] ?? 0)),
    );
  }
  return [...porSuplemento].map(([suplemento, toneladas]) => ({
    fazendaId: fazenda.id,
    clienteId: fazenda.cliente_id,
    suplemento,
    toneladas,
  }));
}

function consumosDaRegiao(linhas: LinhasDaRegiao, nucleo: LinhasDoNucleo) {
  const janela = mesesDaJanela(linhas.hoje);
  return nucleo.fazendas.flatMap((fazenda) => {
    const versaoId = versaoDaFazenda(nucleo, fazenda.id);
    return versaoId === null ? [] : consumosDaVersao(nucleo, { fazenda, versaoId }, janela);
  });
}

function agrupar(
  consumos: ReadonlyArray<Consumo>,
  chaveDe: (consumo: Consumo) => { readonly id: string; readonly nome: string },
  detalheDe: (grupo: ReadonlyArray<Consumo>) => string,
): ReadonlyArray<LinhaDeNucleo> {
  const grupos = new Map<string, { nome: string; consumos: Array<Consumo> }>();
  for (const consumo of consumos) {
    const { id, nome } = chaveDe(consumo);
    const grupo = grupos.get(id) ?? { nome, consumos: [] };
    grupo.consumos.push(consumo);
    grupos.set(id, grupo);
  }
  return [...grupos]
    .map(([id, grupo]) => ({
      id,
      nome: grupo.nome,
      detalhe: detalheDe(grupo.consumos),
      toneladas: Array.from({ length: MESES_DA_JANELA }, (_, mes) =>
        arredondar(grupo.consumos.reduce((total, { toneladas }) => total + (toneladas[mes] ?? 0), 0)),
      ),
    }))
    .toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function contar(quantidade: number, singular: string, plural: string) {
  return `${String(quantidade)} ${quantidade === 1 ? singular : plural}`;
}

function clientesDe(grupo: ReadonlyArray<Consumo>) {
  return contar(new Set(grupo.map(({ clienteId }) => clienteId)).size, 'cliente', 'clientes');
}

function agrupamentos(linhas: LinhasDaRegiao, nucleo: LinhasDoNucleo, consumos: ReadonlyArray<Consumo>) {
  const responsavel = (clienteId: string) =>
    atribuicoesVigentes(linhas).find(
      ({ cliente_id, tipo, temporaria }) => cliente_id === clienteId && tipo === 'responsavel' && !temporaria,
    )?.consultor_id;
  const regiaoDe = (fazendaId: string) => nucleo.fazendas.find(({ id }) => id === fazendaId)?.regiao_id ?? null;
  return {
    nucleo: agrupar(consumos, ({ suplemento }) => ({ id: suplemento, nome: suplemento }), clientesDe),
    consultor: agrupar(
      consumos,
      ({ clienteId }) => ({ id: responsavel(clienteId) ?? 'sem', nome: nomeDoUsuario(linhas, responsavel(clienteId)) }),
      clientesDe,
    ),
    cliente: agrupar(
      consumos,
      ({ clienteId }) => ({
        id: clienteId,
        nome: linhas.clientes.find(({ id }) => id === clienteId)?.nome ?? 'Cliente',
      }),
      (grupo) => contar(new Set(grupo.map(({ fazendaId }) => fazendaId)).size, 'fazenda', 'fazendas'),
    ),
    regiao: agrupar(
      consumos,
      ({ fazendaId }) => ({
        id: regiaoDe(fazendaId) ?? 'sem',
        nome: linhas.regioes.find(({ id }) => id === regiaoDe(fazendaId))?.nome ?? 'Sem região',
      }),
      clientesDe,
    ),
  };
}

export function nucleoDaRegiao(linhas: LinhasDaRegiao, nucleo: LinhasDoNucleo): NucleoDaRegiaoDeExemplo {
  const janela = mesesDaJanela(linhas.hoje);
  const consumos = consumosDaRegiao(linhas, nucleo);
  const comPlano = new Set(consumos.map(({ clienteId }) => clienteId));
  const primeiro = janela[0];
  const ultimo = janela.at(-1);
  const rotulo = (mes: MesDaJanela | undefined) =>
    mes === undefined ? '' : `${MESES_CURTOS[mes.mes - 1] ?? ''} ${String(mes.ano)}`;
  return {
    origem: 'banco',
    regiao: nomeDaRegiao(linhas),
    janela: `${rotulo(primeiro)} – ${rotulo(ultimo)}`,
    meses: janela.map(({ mes }) => MESES_CURTOS[mes - 1] ?? ''),
    epocas: janela.map(({ mes }) => epocaDe(mes)),
    clientesSemPlano: clientesVisiveis(linhas).filter(({ id }) => !comPlano.has(id)).length,
    agrupamentos: agrupamentos(linhas, nucleo, consumos),
  };
}
