import type { GravacaoNaBarra } from '../componentes/CorpoDoPadrao.tsx';
import type { GravacaoDoPadrao } from './usePadraoDocumental.ts';

export function gravacaoNaBarra<C>(
  gravacao: GravacaoDoPadrao<C>,
  conteudo: C,
  aoGuardar?: () => void,
): GravacaoNaBarra {
  return {
    acao: gravacao.acao,
    aviso: gravacao.aviso,
    aoSalvar: () => {
      gravacao.salvar(conteudo, aoGuardar);
    },
    aoPublicar: () => {
      gravacao.publicar(conteudo, aoGuardar);
    },
  };
}
