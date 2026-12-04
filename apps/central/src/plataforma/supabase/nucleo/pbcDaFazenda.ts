import type {
  DadosDoPbcDaTelaDeVisao,
  EntregaRecebidaDaTelaDeVisao,
  PastoDaTelaDePastagem,
  TomDaTelaDeVisao,
} from '@central/aplicacao';
import { blocoDaNutricao, blocoDaProducao } from './blocosDaNutricao.ts';
import { areaEfetivaTotal, blocoDaArea, blocoDoRebanho, formatar, uaTotal } from './blocosDoPbc.ts';

export type CategoriaDoPbc = { readonly nome: string; readonly cabecas: number };

export type LeituraDoPbc = {
  readonly hojeIso: string;
  readonly fazenda: string;
  readonly cliente: string;
  readonly consultora: string;
  readonly pastos: ReadonlyArray<PastoDaTelaDePastagem>;
  readonly rebanho: {
    readonly cabecas: number;
    readonly ua: number;
    readonly lotes: number;
    readonly semPesagem: number;
    readonly categorias: ReadonlyArray<CategoriaDoPbc>;
  };
  readonly gmd: number | null;
  readonly mortalidade: { readonly valor: number; readonly base: number } | null;
  readonly consumo: { readonly real: number; readonly alvo: number } | null;
  readonly custo: { readonly real: number; readonly planejado: number; readonly total: number } | null;
  readonly suplementoKg: number;
  readonly demandaDaSemanaKg: number | null;
  readonly chuva: { readonly mm: number; readonly media: number | null } | null;
  readonly acoes: {
    readonly abertas: number;
    readonly vencidas: number;
    readonly feitas: number;
    readonly total: number;
  };
  readonly alertasCriticos: number;
  readonly entregas: ReadonlyArray<EntregaRecebidaDaTelaDeVisao>;
  readonly indice: ReadonlyArray<{ readonly rotulo: string; readonly percentual: number }>;
  readonly metas: ReadonlyArray<{ readonly rotulo: string; readonly valor: string; readonly tom: TomDaTelaDeVisao }>;
  readonly abates: number;
  readonly arrobas: number;
};

function diasDoPeriodo(hojeIso: string): string {
  const [ano, mes, dia] = hojeIso.split('-');
  if (ano === undefined || mes === undefined || dia === undefined) return hojeIso;
  const fim = `${dia}/${mes}/${ano}`;
  const inicio = new Date(`${hojeIso}T12:00:00Z`);
  inicio.setUTCDate(inicio.getUTCDate() - 90);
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
  const tom: TomDaTelaDeVisao = valor >= 85 ? 'ok' : valor >= 70 ? 'warning' : 'danger';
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
  if (relacao > 0.9) return 'warning';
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
  return pasto.lotacaoUaHa === null ? 'sem base' : formatar(pasto.lotacaoUaHa, 2);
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
      uaHa: area === 0 ? 'sem base' : formatar(ua / area, 2),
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
    antesEDepois: { linhaDeBase: 'sem linha de base registrada', itens: [] },
    blocos: [blocoDaArea(leitura), blocoDoRebanho(leitura), blocoDaNutricao(leitura), blocoDaProducao(leitura)],
    notas: [],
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
