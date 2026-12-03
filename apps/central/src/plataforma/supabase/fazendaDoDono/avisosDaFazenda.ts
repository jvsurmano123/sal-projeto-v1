import type {
  AvisoDaFazenda,
  EntregaRecebida,
  RevisaoDeSincronizacao,
} from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import { diaCurto } from './formatos.ts';

export type FontesDosAvisos = {
  readonly hoje: string;
  readonly revisoes: ReadonlyArray<RevisaoDeSincronizacao>;
  readonly entregas: ReadonlyArray<EntregaRecebida>;
  readonly aprovacoesPendentes: number;
  readonly acoes: ReadonlyArray<{
    readonly id: string;
    readonly titulo: string;
    readonly prazo: string;
    readonly situacao: string;
  }>;
};

function plural(quantidade: number, singular: string, varios: string): string {
  return `${String(quantidade)} ${quantidade === 1 ? singular : varios}`;
}

function avisoDeRevisoes(fontes: FontesDosAvisos): ReadonlyArray<AvisoDaFazenda> {
  if (fontes.revisoes.length === 0) return [];
  return [
    {
      id: 'revisoes',
      gravidade: 'conflict',
      titulo: `${plural(fontes.revisoes.length, 'lançamento', 'lançamentos')} em revisão`,
      texto: 'Lançamentos do campo esperam alguém decidir em Revisões.',
      quando: 'agora',
    },
  ];
}

function avisoDeAprovacoes(fontes: FontesDosAvisos): ReadonlyArray<AvisoDaFazenda> {
  if (fontes.aprovacoesPendentes === 0) return [];
  return [
    {
      id: 'aprovacoes',
      gravidade: 'warning',
      titulo: `${plural(fontes.aprovacoesPendentes, 'pedido', 'pedidos')} esperando aprovação`,
      texto: 'Veja em Aprovações.',
      quando: 'agora',
    },
  ];
}

function avisosDeAcoes(fontes: FontesDosAvisos): ReadonlyArray<AvisoDaFazenda> {
  return fontes.acoes
    .filter((acao) => acao.situacao === 'aberta' && acao.prazo < fontes.hoje)
    .map((acao): AvisoDaFazenda => ({
      id: `acao-${acao.id}`,
      gravidade: 'danger',
      titulo: `Ação vencida: ${acao.titulo}`,
      texto: `O prazo era ${diaCurto(acao.prazo)}.`,
      quando: diaCurto(acao.prazo),
    }));
}

function avisosDeEntregas(fontes: FontesDosAvisos): ReadonlyArray<AvisoDaFazenda> {
  return fontes.entregas
    .filter((entrega) => entrega.nova === 'sim')
    .map((entrega): AvisoDaFazenda => ({
      id: `entrega-${entrega.id}`,
      gravidade: 'info',
      titulo: `Entrega nova: ${entrega.titulo}`,
      texto: `${entrega.autora} · ${entrega.detalhe}`,
      quando: 'não aberta',
    }));
}

export function avisosDaFazenda(fontes: FontesDosAvisos): ReadonlyArray<AvisoDaFazenda> {
  return [
    ...avisosDeAcoes(fontes),
    ...avisoDeRevisoes(fontes),
    ...avisoDeAprovacoes(fontes),
    ...avisosDeEntregas(fontes),
  ];
}
