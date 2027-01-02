import type { CampoNoAparelho, ItemDaFila } from '@central/aplicacao';
import { esquemaDoPreparoDaVisita } from '@central/contratos';
import {
  montarPreparo,
  preparoDepoisDosFatos,
  type LancamentoDoCampo,
  type PreparoDaVisita,
  type TipoDeLancamento,
} from '@central/dominio';
import { useMemo } from 'react';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';

const TIPOS_QUE_MUDAM_A_ACAO: ReadonlyArray<TipoDeLancamento> = ['acao_feita', 'acao_validada', 'acao_reaberta'];

type CampoComPreparo = Pick<CampoNoAparelho, 'foto' | 'fila' | 'preparo'>;

function jaEstavaNoPreparo({ foto }: CampoComPreparo, item: ItemDaFila, geradoEm: string): boolean {
  if (item.situacao !== 'aceito') return false;
  const noServidor = foto.eventos.find(({ id }) => id === item.lancamento.id)?.sincronizadoEm;
  return Date.parse(noServidor ?? item.enviadoEm ?? '') <= Date.parse(geradoEm);
}

function fatosDepoisDoPreparo(campo: CampoComPreparo, geradoEm: string): ReadonlyArray<LancamentoDoCampo> {
  return campo.fila
    .filter(
      (item) =>
        TIPOS_QUE_MUDAM_A_ACAO.includes(item.lancamento.tipo) &&
        (item.situacao === 'aguardando_envio' || item.situacao === 'aceito') &&
        !jaEstavaNoPreparo(campo, item, geradoEm),
    )
    .map(({ lancamento }) => lancamento);
}

export function preparoNoCelular(campo: CampoComPreparo): PreparoDaVisita | null {
  const lido = esquemaDoPreparoDaVisita.safeParse(campo.preparo);
  if (!lido.success) return null;
  return preparoDepoisDosFatos(montarPreparo(lido.data), fatosDepoisDoPreparo(campo, lido.data.geradoEm));
}

export function usePreparo(): PreparoDaVisita | null {
  const { campo } = useFazendaNoCampo();
  return useMemo(() => preparoNoCelular(campo), [campo]);
}

export type DecisaoGuardada = 'na_fila' | 'em_revisao';

export function decisaoGuardada(fila: ReadonlyArray<ItemDaFila>, acaoId: string): DecisaoGuardada | null {
  const daAcao = fila.filter(
    ({ lancamento }) =>
      (lancamento.tipo === 'acao_validada' || lancamento.tipo === 'acao_reaberta') &&
      lancamento.payload.acaoId === acaoId,
  );
  if (daAcao.some(({ situacao }) => situacao === 'aguardando_envio')) return 'na_fila';
  return daAcao.at(-1)?.situacao === 'em_revisao' ? 'em_revisao' : null;
}
