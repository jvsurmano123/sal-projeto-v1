import { resumirNps, trimestreDoDia } from '@central/dominio';
import type {
  AprovacoesDeExemplo,
  DespesaDoConsultor,
  EntregaParaAprovar,
  ItemDaDespesa,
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

export type LinhaDaDespesaEnviada = {
  readonly id: string;
  readonly consultor_id: string;
  readonly dia: string;
  readonly categoria: string;
  readonly km: number | null;
  readonly valor: number | null;
  readonly detalhe: string;
  readonly foto_ref: string | null;
  readonly visita_id: string | null;
  readonly sem_comprovante: boolean;
  readonly motivo_sem_comprovante: string | null;
  readonly valor_por_km: number | null;
};

export type LinhaDaParteEnviada = {
  readonly despesa_id: string;
  readonly cliente_id: string | null;
  readonly valor: number;
  readonly repassar: boolean;
};

export type LinhasDasDespesasDaRegiao = {
  readonly despesas: ReadonlyArray<LinhaDaDespesaEnviada>;
  readonly partes: ReadonlyArray<LinhaDaParteEnviada>;
  readonly visitas: ReadonlyArray<{ readonly id: string; readonly fazenda_id: string }>;
  readonly fazendas: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly fotos: ReadonlyArray<{ readonly despesa_id: string; readonly url: string }>;
};

const ROTULO_DA_CATEGORIA: Readonly<Record<string, string>> = {
  km: 'Km (odômetro)',
  pedagio: 'Pedágio',
  hospedagem: 'Hospedagem',
  alimentacao: 'Alimentação',
  outra: 'Outra',
};

const SEM_VISITA = 'sem visita';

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

export type EntregasDaRegiaoComBase = {
  readonly pedidos: ReadonlyArray<LinhaDoPedido>;
  readonly bases: ReadonlyMap<string, BaseDaEntregaDaRegiao>;
};

export function aprovacoesDaRegiao(
  linhas: LinhasDaRegiao,
  entregas: ReadonlyArray<LinhaDoPedido> | EntregasDaRegiaoComBase,
  despesas: LinhasDasDespesasDaRegiao,
): AprovacoesDeExemplo {
  const { pedidos, bases } =
    'pedidos' in entregas ? entregas : { pedidos: entregas, bases: new Map<string, BaseDaEntregaDaRegiao>() };
  return {
    origem: 'banco',
    regiao: nomeDaRegiao(linhas),
    entregas: pedidos
      .toSorted((a, b) => a.solicitado_em.localeCompare(b.solicitado_em))
      .map((pedido) => entregaDoPedido(linhas, pedido, bases.get(pedido.id))),
    despesas: despesasDoConsultor(linhas, despesas),
  };
}

function comprovanteDa(linha: LinhaDaDespesaEnviada): ItemDaDespesa['comprovante'] {
  if (linha.categoria === 'km') return 'odometro';
  return linha.sem_comprovante || linha.foto_ref === null ? 'sem_comprovante' : 'recibo';
}

function itemDaDespesa(
  linhas: LinhasDaRegiao,
  linhasDasDespesas: LinhasDasDespesasDaRegiao,
  linha: LinhaDaDespesaEnviada,
): ItemDaDespesa {
  const visita = linhasDasDespesas.visitas.find(({ id }) => id === linha.visita_id);
  const fazenda = linhasDasDespesas.fazendas.find(({ id }) => id === visita?.fazenda_id);
  const categoria = ROTULO_DA_CATEGORIA[linha.categoria] ?? linha.categoria;
  const partes = linhasDasDespesas.partes
    .filter(({ despesa_id }) => despesa_id === linha.id)
    .map((parte) => ({
      cliente:
        parte.cliente_id === null
          ? 'Absorvido pela Máxima'
          : (linhas.clientes.find(({ id }) => id === parte.cliente_id)?.nome ?? 'cliente sem acesso'),
      valor: parte.valor,
      repassar: parte.repassar,
    }));
  return {
    id: linha.id,
    consultorId: linha.consultor_id,
    consultor: nomeDoUsuario(linhas, linha.consultor_id),
    mes: periodoDe(linha.dia),
    dia: diaCurto(linha.dia),
    item: linha.detalhe.trim() === '' ? categoria : linha.detalhe,
    categoria,
    fazenda: fazenda?.nome ?? SEM_VISITA,
    valor: linha.valor,
    comprovante: comprovanteDa(linha),
    motivoSemComprovante: linha.motivo_sem_comprovante,
    km: linha.km,
    valorPorKm: linha.valor_por_km,
    origemDoKm: linha.categoria === 'km' ? (linha.foto_ref === null ? 'estimado' : 'foto') : null,
    fotoUrl: linhasDasDespesas.fotos.find(({ despesa_id }) => despesa_id === linha.id)?.url ?? null,
    partes,
  };
}

function despesasDoConsultor(
  linhas: LinhasDaRegiao,
  linhasDasDespesas: LinhasDasDespesasDaRegiao,
): ReadonlyArray<DespesaDoConsultor> {
  const grupos = new Map<string, { consultor: string; mes: string; itens: ItemDaDespesa[] }>();
  for (const linha of linhasDasDespesas.despesas) {
    const item = itemDaDespesa(linhas, linhasDasDespesas, linha);
    const chave = `${linha.consultor_id}:${linha.dia.slice(0, 7)}`;
    const grupo = grupos.get(chave) ?? { consultor: item.consultor, mes: item.mes, itens: [] };
    grupo.itens.push(item);
    grupos.set(chave, grupo);
  }
  return [...grupos.entries()]
    .map(([id, grupo]) => ({
      id,
      consultor: grupo.consultor,
      mes: grupo.mes,
      itens: grupo.itens.toSorted((a, b) => a.dia.localeCompare(b.dia)),
    }))
    .toSorted((a, b) => a.consultor.localeCompare(b.consultor, 'pt-BR'));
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
