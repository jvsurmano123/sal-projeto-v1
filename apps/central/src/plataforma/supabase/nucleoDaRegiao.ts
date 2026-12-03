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
import {
  consumosDoPan,
  MESES_DA_JANELA,
  mesesDaJanela,
  type ConsumoDoPan,
  type LinhasDoNucleo,
  type MesDaJanela,
} from './consumoDoPan.ts';

type Consumo = ConsumoDoPan;

const QUILOS_POR_TONELADA = 1000;
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const PRIMEIRO_MES_DA_SECA = 5;
const ULTIMO_MES_DA_SECA = 10;

function epocaDe(mes: number): EpocaDoMes {
  return mes >= PRIMEIRO_MES_DA_SECA && mes <= ULTIMO_MES_DA_SECA ? 'seca' : 'aguas';
}

function arredondar(valor: number) {
  return Math.round(valor * 10) / 10;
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
        arredondar(grupo.consumos.reduce((total, { quilos }) => total + (quilos[mes] ?? 0), 0) / QUILOS_POR_TONELADA),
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
  const consumos = consumosDoPan(nucleo, janela);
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
