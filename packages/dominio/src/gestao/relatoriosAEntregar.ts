import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import {
  contarDiasEntre,
  criarDiaDaFazenda,
  FUSO_UTC,
  paraDiaDaFazenda,
  paraInstante,
} from '../compartilhado/datas.ts';
import { podeEscreverORelatorio } from './relatorioDaVisitaGuardado.ts';

export type VisitaSemRelatorio = {
  readonly visitaId: string;
  readonly fazendaId: string;
  readonly consultorId: string;
  readonly dia: string;
  readonly prazoEmDias: number;
};

export type SituacaoDoPrazo = 'no_prazo' | 'vence_hoje' | 'atrasado';

export type RelatorioAEntregar = VisitaSemRelatorio & {
  readonly vence: string;
  readonly diasRestantes: number;
  readonly situacao: SituacaoDoPrazo;
  readonly texto: string;
};

export type SituacaoDoRelatorio =
  | { readonly estado: 'nao_se_aplica' }
  | { readonly estado: 'pendente' }
  | { readonly estado: 'entregue'; readonly entregueEm: string; readonly versao: number };

const MS_POR_DIA = 86_400_000;

function emDias(quantidade: number): string {
  return quantidade === 1 ? '1 dia' : `${String(quantidade)} dias`;
}

function prazoEscrito(diasRestantes: number): Pick<RelatorioAEntregar, 'situacao' | 'texto'> {
  if (diasRestantes === 0) return { situacao: 'vence_hoje', texto: 'Vence hoje' };
  if (diasRestantes > 0) return { situacao: 'no_prazo', texto: `Vence em ${emDias(diasRestantes)}` };
  return { situacao: 'atrasado', texto: `Atrasado há ${emDias(-diasRestantes)}` };
}

export function prazoDoRelatorio(visita: VisitaSemRelatorio, hoje: string): RelatorioAEntregar | null {
  const [dia, atual] = [criarDiaDaFazenda(visita.dia), criarDiaDaFazenda(hoje)];
  if (!dia.ok || !atual.ok) return null;
  const vencimento = paraInstante(Date.parse(dia.valor) + visita.prazoEmDias * MS_POR_DIA);
  const diasRestantes = visita.prazoEmDias - contarDiasEntre(dia.valor, atual.valor);
  return { ...visita, vence: paraDiaDaFazenda(vencimento, FUSO_UTC), diasRestantes, ...prazoEscrito(diasRestantes) };
}

export function relatoriosAEntregar(
  visitas: ReadonlyArray<VisitaSemRelatorio>,
  usuario: UsuarioParaAutorizar,
  hoje: string,
): ReadonlyArray<RelatorioAEntregar> {
  return visitas
    .filter((visita) => podeEscreverORelatorio(usuario, visita).ok)
    .flatMap((visita) => prazoDoRelatorio(visita, hoje) ?? [])
    .toSorted((um, outro) => um.diasRestantes - outro.diasRestantes);
}

export function situacaoDoRelatorio(
  visita: { readonly situacao: string },
  ultimaEntrega: { readonly entregueEm: string; readonly versao: number } | null,
): SituacaoDoRelatorio {
  if (ultimaEntrega !== null) {
    return { estado: 'entregue', entregueEm: ultimaEntrega.entregueEm, versao: ultimaEntrega.versao };
  }
  return { estado: visita.situacao === 'concluida' ? 'pendente' : 'nao_se_aplica' };
}
