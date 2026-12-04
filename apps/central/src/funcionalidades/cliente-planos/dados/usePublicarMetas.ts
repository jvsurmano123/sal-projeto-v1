import type { DadosDasMetasDaTelaDePlanos, IndicadorDeMetaDaTelaDePlanos } from '@central/aplicacao';
import { useGravacaoDeDocumento } from '../../cliente/index.ts';

export function usePublicarMetas(props: {
  readonly fazendaId: string;
  readonly conteudo: DadosDasMetasDaTelaDePlanos;
  readonly indicadores: ReadonlyArray<IndicadorDeMetaDaTelaDePlanos>;
  readonly aoRecarregar: () => void;
}) {
  const gravacao = useGravacaoDeDocumento();
  const publicar = () => {
    const entrada = {
      indicadores: props.indicadores.map((indicador) => ({
        id: indicador.id,
        sugestao: indicador.sugestao,
        acordado: indicador.acordado,
      })),
      observacao: props.conteudo.observacao,
    };
    void gravacao
      .gravar({
        fazendaId: props.fazendaId,
        tipo: 'metas',
        ano: props.conteudo.anoAcordado,
        acao: 'publicar',
        entrada: { ...entrada },
      })
      .then((gravou) => {
        if (gravou) props.aoRecarregar();
      });
  };
  return { erro: gravacao.erro, publicar };
}
