import { TIPOS_DO_ALERTA } from '../gestao/alerta.ts';
import { DIAS_SEM_LANCAMENTO_PADRAO, formatarDiaBrasileiro } from './datas.ts';
import { categoriasSemPlanoNoPan as alertasDeCategoriasSemPlanoNoPan } from './regras/categoriaSemPlanoNoPan.ts';
import { estoqueAcabando as alertasDeEstoqueAcabando } from './regras/estoque.ts';
import { entregasAtrasadas } from './regras/entregas.ts';
import { visitaForaDaFrequencia } from './regras/frequencia.ts';
import { mortalidadeAnormal as alertaDeMortalidadeAnormal } from './regras/mortalidade.ts';
import { renovacaoProxima } from './regras/renovacao.ts';
import { sanitarioAtrasado as alertasDeSanitarioAtrasado } from './regras/sanitario.ts';
import type {
  AcaoParaAlerta,
  AlertaEsperado,
  AlertaVigente,
  EntradaDosAlertasDaFazenda,
  ReconciliacaoDeAlertas,
} from './tipos.ts';

const UM_DIA_EM_MILISSEGUNDOS = 86_400_000;

function alertaDaFazendaSemLancamentos({
  ativa,
  ultimoLancamentoEm,
  temEventos = false,
  agora,
  diasSemLancamento,
}: EntradaDosAlertasDaFazenda): ReadonlyArray<AlertaEsperado> {
  if (!ativa) return [];
  if (ultimoLancamentoEm === null && !temEventos) return [];
  if (ultimoLancamentoEm !== null && agora - ultimoLancamentoEm < diasSemLancamento * UM_DIA_EM_MILISSEGUNDOS)
    return [];
  return [
    {
      tipo: 'fazenda_sem_lancamentos',
      origemId: null,
      gravidade: 'atencao',
      titulo: 'Fazenda sem lançamentos',
      detalhe: `Nenhum lançamento há mais de ${String(diasSemLancamento)} dias`,
    },
  ];
}

function alertaDaAcaoVencida(acao: AcaoParaAlerta): AlertaEsperado {
  return {
    tipo: 'acao_vencida',
    origemId: acao.id,
    gravidade: acao.prioridade === 'alta' ? 'critico' : 'atencao',
    titulo: `Ação vencida · ${acao.titulo}`,
    detalhe: `Venceu em ${formatarDiaBrasileiro(acao.prazo)}`,
  };
}

function alertasDasAcoesVencidas({
  acoes,
  hoje,
}: Pick<EntradaDosAlertasDaFazenda, 'acoes' | 'hoje'>): ReadonlyArray<AlertaEsperado> {
  return acoes
    .filter((acao) => acao.situacao === 'aberta' && acao.prazo < hoje)
    .map((acao) => alertaDaAcaoVencida(acao));
}

export function condicoesDeAlertaDaFazenda(entrada: EntradaDosAlertasDaFazenda): ReadonlyArray<AlertaEsperado> {
  const mortes = entrada.mortes ?? [];
  const rebanho = entrada.rebanho ?? 0;
  const estoques = entrada.estoques ?? [];
  const sanidades = entrada.sanidades ?? [];
  const categorias = entrada.categoriasSemPlanoNoPan ?? [];
  const limites = entrada.limites ?? null;
  const rotina = entrada.rotina ?? null;
  return [
    ...alertaDaFazendaSemLancamentos(entrada),
    ...alertasDasAcoesVencidas(entrada),
    ...alertaDeMortalidadeAnormal({ mortes, rebanho, hoje: entrada.hoje, limites }),
    ...alertasDeEstoqueAcabando({ estoques, limites }),
    ...alertasDeSanitarioAtrasado({ sanidades, hoje: entrada.hoje }),
    ...alertasDeCategoriasSemPlanoNoPan({ categorias }),
    ...renovacaoProxima({ rotina, hoje: entrada.hoje }),
    ...visitaForaDaFrequencia({ rotina, hoje: entrada.hoje }),
    ...entregasAtrasadas({ entregas: entrada.entregas, hoje: entrada.hoje }),
  ];
}

export function condicoesDeAlertaComOPadrao(entrada: Omit<EntradaDosAlertasDaFazenda, 'diasSemLancamento'>) {
  return condicoesDeAlertaDaFazenda({ ...entrada, diasSemLancamento: DIAS_SEM_LANCAMENTO_PADRAO });
}

function chaveDoAlerta(tipo: string, origemId: string | null): string {
  return `${tipo}:${origemId ?? ''}`;
}

function ehDoMotor(tipo: string): boolean {
  return TIPOS_DO_ALERTA.some((conhecido) => conhecido === tipo);
}

export function reconciliarAlertasDaFazenda({
  existentes,
  esperados,
}: {
  readonly existentes: ReadonlyArray<AlertaVigente>;
  readonly esperados: ReadonlyArray<AlertaEsperado>;
}): ReconciliacaoDeAlertas {
  const doMotor = existentes.filter((alerta) => ehDoMotor(alerta.tipo));
  const esperadas = new Set(esperados.map((alerta) => chaveDoAlerta(alerta.tipo, alerta.origemId)));
  const vigentes = new Set(doMotor.map((alerta) => chaveDoAlerta(alerta.tipo, alerta.origemId)));
  return {
    abrir: esperados.filter((alerta) => !vigentes.has(chaveDoAlerta(alerta.tipo, alerta.origemId))),
    fechar: doMotor
      .filter((alerta) => !esperadas.has(chaveDoAlerta(alerta.tipo, alerta.origemId)))
      .map((alerta) => alerta.id),
  };
}
