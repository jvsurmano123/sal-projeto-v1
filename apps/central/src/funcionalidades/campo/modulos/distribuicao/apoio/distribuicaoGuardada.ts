import type { CampoNoAparelho } from '@central/aplicacao';
import { distribuicoesForaDosNumeros, type QuemLancou } from '@central/dominio';

export type DistribuicaoGuardada = {
  readonly id: string;
  readonly loteId: string;
  readonly sacos: number;
  readonly registradoEm: string;
  readonly autorId: string;
  readonly autorNome: string | null;
};

type FilaDoAparelho = Pick<CampoNoAparelho, 'fila' | 'naoRefletidos'>;

export function guardadasNoCocho(
  { fila, naoRefletidos }: FilaDoAparelho,
  cochoId: string,
  dia: string,
): ReadonlyArray<DistribuicaoGuardada> {
  return distribuicoesForaDosNumeros(fila, naoRefletidos, { cochoId, dia }).flatMap(
    ({ lancamento, autorId, autorNome = null }) =>
      lancamento.tipo === 'distribuicao'
        ? [
            {
              id: lancamento.id,
              loteId: lancamento.payload.loteId,
              sacos: lancamento.payload.sacos,
              registradoEm: lancamento.registradoEm,
              autorId,
              autorNome,
            },
          ]
        : [],
  );
}

export function somarSacos(guardadas: ReadonlyArray<DistribuicaoGuardada>): number {
  return guardadas.reduce((soma, { sacos }) => soma + sacos, 0);
}

export function quemGuardou({ autorId, autorNome }: DistribuicaoGuardada, usuarioId: string): QuemLancou {
  if (autorId === usuarioId) return { tipo: 'voce' };
  const nome = autorNome?.trim() ?? '';
  return nome === '' ? { tipo: 'outra_pessoa' } : { tipo: 'pessoa', nome };
}
