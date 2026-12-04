import type { DadosDoPlanoTaticoDaTelaDePlanos } from '@central/aplicacao';
import { useGravacaoDeDocumento } from '../../cliente/index.ts';
import type { useRascunhoDoPlano } from '../componentes/useRascunhoDoPlano.ts';

type Rascunho = ReturnType<typeof useRascunhoDoPlano>;

export function useGravacaoDoPlano(props: {
  readonly fazendaId: string;
  readonly conteudo: DadosDoPlanoTaticoDaTelaDePlanos;
  readonly rascunho: Rascunho;
  readonly aoRecarregar: () => void;
}) {
  const gravacao = useGravacaoDeDocumento();
  const gravar = (acao: 'rascunho' | 'publicar') => {
    const { conteudo, rascunho, fazendaId, aoRecarregar } = props;
    void gravacao
      .gravar({
        fazendaId,
        tipo: 'plano_tatico',
        ano: Number(conteudo.periodo),
        acao,
        entrada: {
          periodo: conteudo.periodo,
          capacidadeDoConfinamento: conteudo.capacidadeDoConfinamento,
          sistemaDoConfinamento: conteudo.sistemaDoConfinamento,
          sistemas: rascunho.sistemas,
          entradas: rascunho.entradas,
          meses: conteudo.meses,
        },
      })
      .then((gravou) => {
        if (gravou) aoRecarregar();
      });
  };
  return {
    erro: gravacao.erro,
    salvar: () => {
      gravar('rascunho');
    },
    publicar: () => {
      gravar('publicar');
    },
  };
}
