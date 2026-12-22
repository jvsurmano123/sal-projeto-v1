import {
  respostasNoAparelho,
  roteiroDaVisita,
  roteiroVersaoNoAparelho,
  type ConteudoDoRoteiroDeVisita,
  type ItemDoRoteiroDeVisita,
  type PreparoDaVisita,
  type RespostaDoItem,
  type VisitaNoAparelho,
} from '@central/dominio';
import { useMemo } from 'react';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { usePreparo } from './preparoNoCelular.ts';

export type RoteiroNoCelular =
  | { readonly tipo: 'nao_baixado' }
  | { readonly tipo: 'sem_roteiro' }
  | { readonly tipo: 'pronto'; readonly itens: ReadonlyArray<ItemDoRoteiroDeVisita> };

export type RespostasNoCelular = ReadonlyMap<string, RespostaDoItem>;

type VisitaComecada = { readonly versaoId: string | null; readonly abertaEm: string };

type Fontes = {
  readonly preparo: Pick<PreparoDaVisita, 'roteiros'> | null;
  readonly doPacote: ConteudoDoRoteiroDeVisita | undefined;
  readonly agora: number;
};

export function roteiroNoCelular(
  { versaoId, abertaEm }: VisitaComecada,
  { preparo, doPacote, agora }: Fontes,
): RoteiroNoCelular {
  const visita = { roteiro: [], checkinEm: abertaEm, roteiroVersaoId: versaoId };
  const publicado = roteiroDaVisita(visita, preparo?.roteiros ?? [], agora);
  const conteudo = publicado?.conteudo ?? doPacote;
  if (conteudo === undefined) return { tipo: 'nao_baixado' };
  const itens = conteudo.secoes.flatMap((secao) => secao.itens);
  return itens.length === 0 ? { tipo: 'sem_roteiro' } : { tipo: 'pronto', itens };
}

export function useRoteiroDaVisita({ visitaId, abertaEm }: Pick<VisitaNoAparelho, 'visitaId' | 'abertaEm'>) {
  const { campo, perfil } = useFazendaNoCampo();
  const { agora } = useCasosDoCampo();
  const preparo = usePreparo();
  const { fila } = campo;
  const autorId = perfil.usuarioId;
  const respostas: RespostasNoCelular = useMemo(
    () => respostasNoAparelho(fila, { visitaId, autorId }),
    [fila, visitaId, autorId],
  );
  const versaoId = roteiroVersaoNoAparelho(fila, { visitaId, autorId });
  const doPacote = campo.foto.consultor?.roteiro;
  return { roteiro: roteiroNoCelular({ versaoId, abertaEm }, { preparo, doPacote, agora: agora() }), respostas };
}

export function respondidosNoRoteiro(roteiro: RoteiroNoCelular, respostas: RespostasNoCelular) {
  if (roteiro.tipo !== 'pronto') return { feitos: respostas.size, total: 0 };
  return { feitos: roteiro.itens.filter(({ id }) => respostas.has(id)).length, total: roteiro.itens.length };
}
