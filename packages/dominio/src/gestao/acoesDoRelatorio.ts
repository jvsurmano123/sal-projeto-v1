import type { AcaoDoPlano } from './acao.ts';

export const ESTADOS_DA_ACAO_NO_RELATORIO = ['cumprida', 'feita_a_conferir', 'aberta', 'vencida'] as const;

export type EstadoDaAcaoNoRelatorio = (typeof ESTADOS_DA_ACAO_NO_RELATORIO)[number];

export const PALAVRA_DA_ACAO_NO_RELATORIO: Readonly<Record<EstadoDaAcaoNoRelatorio, string>> = {
  cumprida: 'Cumprida',
  feita_a_conferir: 'Feita, a conferir',
  aberta: 'Aberta',
  vencida: 'Vencida',
};

export const RESPONSAVEL_SEM_NOME = 'Responsável não identificado';

export type AcaoDaFazenda = Pick<
  AcaoDoPlano,
  'id' | 'titulo' | 'prazo' | 'responsavelId' | 'situacao' | 'origem' | 'origemId' | 'validadaEm'
> & { readonly criadaEm?: string | null | undefined };

export type NomeDaPessoa = { readonly usuarioId: string; readonly nome: string };

export type VisitaEntregue = {
  readonly visitaId: string;
  readonly dia: string;
  readonly encerradaEm: string;
  readonly entregueEm: string;
  readonly versao: number;
};

export type AcaoNoRelatorio = {
  readonly id: string;
  readonly titulo: string;
  readonly responsavel: string;
  readonly prazo: string;
  readonly estado: EstadoDaAcaoNoRelatorio;
};

export type VisitaAnterior = Pick<VisitaEntregue, 'visitaId' | 'encerradaEm'>;

type VisitaDasAcoes = { readonly id: string; readonly checkoutEm: string | null };

export type VisitasAnteriores = {
  readonly ultimaEntregue: Pick<VisitaEntregue, 'encerradaEm'> | null;
  readonly anterior: VisitaAnterior | null;
};

type Mudancas = VisitasAnteriores & {
  readonly acoes: ReadonlyArray<AcaoDaFazenda>;
  readonly visita: VisitaDasAcoes;
};

export function estadoDaAcaoNoRelatorio(
  { situacao, prazo }: Pick<AcaoDoPlano, 'situacao' | 'prazo'>,
  hoje: string,
): EstadoDaAcaoNoRelatorio {
  if (situacao === 'validada') return 'cumprida';
  if (situacao === 'feita') return 'feita_a_conferir';
  return prazo < hoje ? 'vencida' : 'aberta';
}

export function nomeDaPessoa(usuarioId: string, nomes: ReadonlyArray<NomeDaPessoa>): string {
  return nomes.find((pessoa) => pessoa.usuarioId === usuarioId)?.nome ?? RESPONSAVEL_SEM_NOME;
}

export function acaoNoRelatorio(
  acao: AcaoDaFazenda,
  { nomes, hoje }: { readonly nomes: ReadonlyArray<NomeDaPessoa>; readonly hoje: string },
): AcaoNoRelatorio {
  return {
    id: acao.id,
    titulo: acao.titulo,
    responsavel: nomeDaPessoa(acao.responsavelId, nomes),
    prazo: acao.prazo,
    estado: estadoDaAcaoNoRelatorio(acao, hoje),
  };
}

export function ehDaVisita({ origem, origemId }: AcaoDaFazenda, visitaId: string): boolean {
  return origem === 'visita' && origemId === visitaId;
}

export function acoesCombinadas(acoes: ReadonlyArray<AcaoDaFazenda>, visitaId: string): ReadonlyArray<AcaoDaFazenda> {
  return acoes
    .filter((acao) => ehDaVisita(acao, visitaId) && acao.situacao !== 'cancelada')
    .toSorted((uma, outra) => uma.prazo.localeCompare(outra.prazo));
}

function depoisDe(instante: string | null | undefined, referencia: string | null | undefined): boolean {
  return Date.parse(instante ?? '') > Date.parse(referencia ?? '');
}

export function temVisitaAnterior({ ultimaEntregue, anterior }: VisitasAnteriores): boolean {
  return ultimaEntregue !== null || anterior !== null;
}

export function contaDesdeAUltima(
  { situacao, validadaEm }: Pick<AcaoDaFazenda, 'situacao' | 'validadaEm'>,
  { ultimaEntregue, anterior }: VisitasAnteriores,
): boolean {
  if (situacao === 'cancelada') return false;
  if (situacao !== 'validada') return true;
  return ultimaEntregue === null ? anterior !== null : depoisDe(validadaEm, ultimaEntregue.encerradaEm);
}

export function acoesDesdeAUltima({ acoes, visita, ...anteriores }: Mudancas): ReadonlyArray<AcaoDaFazenda> {
  return acoes.filter(
    (acao) =>
      !ehDaVisita(acao, visita.id) &&
      !depoisDe(acao.criadaEm, visita.checkoutEm) &&
      contaDesdeAUltima(acao, anteriores),
  );
}

export function porEstadoEPrazo(uma: AcaoNoRelatorio, outra: AcaoNoRelatorio): number {
  const ordem = ESTADOS_DA_ACAO_NO_RELATORIO;
  return ordem.indexOf(uma.estado) - ordem.indexOf(outra.estado) || uma.prazo.localeCompare(outra.prazo);
}
