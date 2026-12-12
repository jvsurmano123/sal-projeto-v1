import type { DadosDoPbcDaTelaDeVisao, PastoDaTelaDePastagem, TomDaTelaDeVisao } from '../pagina-do-cliente/index.ts';
import { antesEDepoisDoPbc } from './antesEDepoisDoPbc.ts';
import { blocoDaNutricao, blocoDaProducao } from './blocosDaNutricao.ts';
import { areaEfetivaTotal, blocoDaArea, blocoDoRebanho, formatar, uaTotal } from './blocosDoPbc.ts';
import type { LeituraDoPbc } from './leituraDoPbc.ts';

export type { CategoriaDoPbc, LeituraDoPbc } from './leituraDoPbc.ts';

const DIAS_DO_PERIODO = 90;
const INDICE_NA_META = 85;
const INDICE_EM_ATENCAO = 70;
const LOTACAO_EM_ATENCAO = 0.9;
const CASAS_DA_LOTACAO = 2;

function diasDoPeriodo(hojeIso: string): string {
  const [ano, mes, dia] = hojeIso.split('-');
  if (ano === undefined || mes === undefined || dia === undefined) return hojeIso;
  const fim = `${dia}/${mes}/${ano}`;
  const inicio = new Date(`${hojeIso}T12:00:00Z`);
  inicio.setUTCDate(inicio.getUTCDate() - DIAS_DO_PERIODO);
  const rotulo = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(inicio);
  return `${rotulo} – ${fim}`;
}

function indiceDeExecucao(componentes: LeituraDoPbc['indice']): DadosDoPbcDaTelaDeVisao['indiceDeExecucao'] {
  if (componentes.length === 0) {
    return {
      valor: 0,
      escala: 100,
      palavra: 'Sem base',
      tom: 'estimado',
      composicao: 'Sem componentes com base no período: cocho, sanitário, tratos, ações e lançamentos.',
    };
  }
  const valor = Math.round(componentes.reduce((soma, item) => soma + item.percentual, 0) / componentes.length);
  const tom: TomDaTelaDeVisao = valor >= INDICE_NA_META ? 'ok' : valor >= INDICE_EM_ATENCAO ? 'warning' : 'danger';
  return {
    valor,
    escala: 100,
    palavra: tom === 'ok' ? 'Na meta' : tom === 'warning' ? 'Atenção' : 'Crítico',
    tom,
    composicao: componentes.map((item) => `${item.rotulo} ${String(Math.round(item.percentual))}%`).join(' · '),
  };
}

type TomDaLinha = DadosDoPbcDaTelaDeVisao['detalheDaLotacao']['linhas'][number]['tom'];

function tomDaLinha(pasto: PastoDaTelaDePastagem): TomDaLinha {
  if ((pasto.vedadoHaDias ?? 0) > 0) return 'fora';
  if (pasto.lotacaoUaHa === null || pasto.suporteUaHa === 0) return 'estimado';
  const relacao = pasto.lotacaoUaHa / pasto.suporteUaHa;
  if (relacao > 1) return 'danger';
  if (relacao > LOTACAO_EM_ATENCAO) return 'warning';
  return 'ok';
}

function situacaoDaLinha(pasto: PastoDaTelaDePastagem): string {
  const tom = tomDaLinha(pasto);
  if (tom === 'fora') return 'fora da conta';
  if (tom === 'estimado') return 'sem base';
  if (tom === 'danger') return '✕ Acima';
  if (tom === 'warning') return '⚠ Atenção';
  return '✓ Na meta';
}

function uaDaLinha(pasto: PastoDaTelaDePastagem): string {
  if ((pasto.vedadoHaDias ?? 0) > 0) return '—';
  return pasto.lotacaoUaHa === null ? 'sem base' : formatar(pasto.lotacaoUaHa, CASAS_DA_LOTACAO);
}

function linhaDoDetalhe(pasto: PastoDaTelaDePastagem) {
  return {
    pasto: `${pasto.nome}${pasto.lote === null ? '' : ` · ${pasto.lote}`}`,
    uaHa: uaDaLinha(pasto),
    situacao: situacaoDaLinha(pasto),
    tom: tomDaLinha(pasto),
  };
}

function detalheDaLotacao(leitura: LeituraDoPbc): DadosDoPbcDaTelaDeVisao['detalheDaLotacao'] {
  const semPesagem = leitura.pastos.filter((pasto) => pasto.semPesagem === 'sim').length;
  const area = areaEfetivaTotal(leitura.pastos);
  const ua = uaTotal(leitura.pastos);
  return {
    sobretitulo: 'Detalhamento · Área e pastagem',
    titulo: 'Lotação',
    trilha: [leitura.fazenda, 'pastos'],
    linhas: leitura.pastos.map(linhaDoDetalhe),
    total: {
      rotulo: `Fazenda · ${formatar(area, 0)} ha efetivos`,
      uaHa: area === 0 ? 'sem base' : formatar(ua / area, CASAS_DA_LOTACAO),
      nota: semPesagem === 0 ? 'todos com peso' : `${String(semPesagem)} sem pesagem`,
    },
    historico: 'Abrir Pastagem para o histórico do pasto →',
  };
}

export function pbcDaFazenda(leitura: LeituraDoPbc): DadosDoPbcDaTelaDeVisao {
  return {
    fazenda: leitura.fazenda,
    consultora: leitura.consultora,
    cliente: leitura.cliente,
    clima: 'sem previsão',
    periodo: diasDoPeriodo(leitura.hojeIso),
    indiceDeExecucao: indiceDeExecucao(leitura.indice),
    antesEDepois: antesEDepoisDoPbc(leitura.linhaDeBase),
    blocos: [blocoDaArea(leitura), blocoDoRebanho(leitura), blocoDaNutricao(leitura), blocoDaProducao(leitura)],
    notas: leitura.notas,
    visoesInternas:
      leitura.alertasCriticos === 0
        ? [{ rotulo: 'Alertas internos abertos', valor: 'nenhum crítico', tom: 'ok' }]
        : [
            {
              rotulo: 'Alertas internos abertos',
              valor: `✕ ${String(leitura.alertasCriticos)} críticos`,
              tom: 'danger',
            },
          ],
    entregasRecebidas: leitura.entregas,
    detalheDaLotacao: detalheDaLotacao(leitura),
  };
}
