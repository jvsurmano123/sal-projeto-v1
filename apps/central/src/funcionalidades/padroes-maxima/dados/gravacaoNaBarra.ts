import type { GravacaoNaBarra } from '../componentes/CorpoDoPadrao.tsx';
import type { GravacaoDoPadrao } from './usePadraoDocumental.ts';

export function gravacaoNaBarra<C>(gravacao: GravacaoDoPadrao<C>, conteudo: C): GravacaoNaBarra {
  return {
    acao: gravacao.acao,
    aviso: gravacao.aviso,
    aoSalvar: () => {
      gravacao.salvar(conteudo);
    },
    aoPublicar: () => {
      gravacao.publicar(conteudo);
    },
  };
}
