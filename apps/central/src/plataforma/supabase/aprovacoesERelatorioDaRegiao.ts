import { resumirNps, trimestreDoDia } from '@central/dominio';
import type {
  AprovacoesDeExemplo,
  EntregaParaAprovar,
  RelatorioGerencialDeExemplo,
  SecaoDoRelatorio,
} from '../../funcionalidades/gestao-regional/portas.ts';
import type { BaseDaEntregaDaRegiao } from './baseDasEntregasDaRegiao.ts';
import { cargaDaRegiao, type LinhasDaCarga } from './cargaDaRegiao.ts';
import {
  cabecasDosClientes,
  clientesVisiveis,
  nomeDaRegiao,
  nomeDoUsuario,
  periodoDe,
  type LinhasDaRegiao,
} from './regiaoDaGestao.ts';
import type { LinhaDaResposta } from './satisfacaoDaRegiao.ts';

export type LinhaDoPedido = {
  readonly id: string;
  readonly titulo: string;
  readonly detalhe: string;
  readonly solicitado_em: string;
  readonly solicitante_id: string;
};

const MS_POR_DIA = 86_400_000;

function diaCurto(instante: string) {
  return `${instante.slice(8, 10)}/${instante.slice(5, 7)}`;
}

function quandoFoi(hoje: string, instante: string) {
  const dias = Math.round((Date.parse(hoje) - Date.parse(instante.slice(0, 10))) / MS_POR_DIA);
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'ontem';
  return `há ${String(dias)} dias`;
}

function entregaDoPedido(
  linhas: LinhasDaRegiao,
  pedido: LinhaDoPedido,
  base: BaseDaEntregaDaRegiao | undefined,
): EntregaParaAprovar {
  const quem = nomeDoUsuario(linhas, pedido.solicitante_id);
  const enviado = `${quem} · enviado ${diaCurto(pedido.solicitado_em)}`;
  return {
    id: pedido.id,
    titulo: pedido.titulo,
    detalhe: pedido.detalhe === '' ? enviado : `${enviado} · ${pedido.detalhe}`,
    quando: quandoFoi(linhas.hoje, pedido.solicitado_em),
    estado: 'Aguardando aprovação',
    baseadoEm: base?.baseadoEm ?? 'versão anterior',
    celulasAlteradas: null,
    nucleoPrevistoEmToneladas: null,
    foraDaTolerancia: null,
    diferenca: [],
  };
}

export function aprovacoesDaRegiao(
  linhas: LinhasDaRegiao,
  pedidos: ReadonlyArray<LinhaDoPedido>,
  bases: ReadonlyMap<string, BaseDaEntregaDaRegiao> = new Map(),
): AprovacoesDeExemplo {
  return {
    origem: 'banco',
    regiao: nomeDaRegiao(linhas),
    entregas: pedidos
      .toSorted((a, b) => a.solicitado_em.localeCompare(b.solicitado_em))
      .map((pedido) => entregaDoPedido(linhas, pedido, bases.get(pedido.id))),
    despesas: [],
  };
}

const SECOES: ReadonlyArray<SecaoDoRelatorio> = [
  { id: 'saude', rotulo: 'Saúde da carteira', exigeDiretoria: 'nao', marcadaDeInicio: 'sim' },
  { id: 'equipe', rotulo: 'Equipe (visitas, entregas, carga)', exigeDiretoria: 'nao', marcadaDeInicio: 'sim' },
  { id: 'renovacoes', rotulo: 'Renovações e clientes em risco', exigeDiretoria: 'nao', marcadaDeInicio: 'sim' },
  { id: 'satisfacao', rotulo: 'Satisfação (NPS)', exigeDiretoria: 'nao', marcadaDeInicio: 'sim' },
  { id: 'nucleo', rotulo: 'Previsão de núcleo', exigeDiretoria: 'nao', marcadaDeInicio: 'nao' },
  { id: 'margem', rotulo: 'Margem por cliente · só diretoria', exigeDiretoria: 'sim', marcadaDeInicio: 'nao' },
];

function textoDoNps(nps: number | null) {
  if (nps === null) return 'sem base';
  return nps > 0 ? `+${String(nps)}` : String(nps);
}

export type EntradaDoRelatorio = {
  readonly carga: LinhasDaCarga;
  readonly respostas: ReadonlyArray<LinhaDaResposta>;
  readonly autor: string;
};

export function relatorioDaRegiao(linhas: LinhasDaRegiao, entrada: EntradaDoRelatorio): RelatorioGerencialDeExemplo {
  const clientes = clientesVisiveis(linhas);
  const cabecas = cabecasDosClientes(linhas, new Set(clientes.map(({ id }) => id)));
  const visitas = linhas.visitas.filter(
    ({ dia, situacao }) => situacao === 'concluida' && dia.slice(0, 7) === linhas.hoje.slice(0, 7),
  ).length;
  const nps =
    resumirNps(
      entrada.respostas.filter(({ trimestre }) => trimestre === trimestreDoDia(linhas.hoje)).map(({ nota }) => nota),
    )?.nps ?? null;
  const plural = clientes.length === 1 ? 'cliente' : 'clientes';
  return {
    origem: 'banco',
    periodo: periodoDe(linhas.hoje),
    regiao: nomeDaRegiao(linhas),
    manchete: `${String(clientes.length)} ${plural} na carteira`,
    resumo: `${String(clientes.length)} ${plural} e ${cabecas.toLocaleString('pt-BR')} cabeças. ${String(visitas)} visitas concluídas no mês. Saúde e entregas em dia ainda sem base.`,
    geradoEm: `Central Máxima · gerado em ${linhas.hoje.split('-').toReversed().join('/')} por ${nomeDoUsuario(linhas, entrada.autor)}`,
    secoes: SECOES,
    indicadores: [
      { rotulo: 'Saúde média', valor: 'sem base' },
      { rotulo: 'Visitas', valor: String(visitas) },
      { rotulo: 'Entregas em dia', valor: 'sem base' },
      { rotulo: 'NPS', valor: textoDoNps(nps) },
    ],
    carga: cargaDaRegiao(linhas, entrada.carga),
  };
}
