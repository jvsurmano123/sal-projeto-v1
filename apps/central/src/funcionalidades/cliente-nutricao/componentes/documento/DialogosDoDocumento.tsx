import type { DocumentoDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { DialogoAprovacao } from './DialogoAprovacao.tsx';
import { DialogoEntregar } from './DialogoEntregar.tsx';
import { DialogoHistorico } from './DialogoHistorico.tsx';
import { DialogoPublicar } from './DialogoPublicar.tsx';

export type EtapaDoDocumento = 'nenhuma' | 'publicar' | 'aprovacao' | 'entregar' | 'historico';

export function DialogosDoDocumento(props: {
  readonly etapa: EtapaDoDocumento;
  readonly documento: DocumentoDoFechamentoDaTelaDeNutricao;
  readonly aoIrPara: (etapa: EtapaDoDocumento) => void;
  readonly aoSimular: () => void;
}) {
  const { etapa, documento } = props;
  const fechar = () => {
    props.aoIrPara('nenhuma');
  };
  const concluir = () => {
    props.aoSimular();
    props.aoIrPara('nenhuma');
  };
  if (etapa === 'publicar') {
    return (
      <DialogoPublicar
        documento={documento}
        aoVoltar={fechar}
        aoPublicar={() => {
          props.aoSimular();
          props.aoIrPara(documento.consultorMarcado === 'sim' ? 'aprovacao' : 'entregar');
        }}
      />
    );
  }
  if (etapa === 'aprovacao') {
    return (
      <DialogoAprovacao
        documento={documento}
        aoFechar={fechar}
        aoEnviar={concluir}
        aoDecidirComoGestor={props.aoSimular}
      />
    );
  }
  if (etapa === 'entregar') {
    return (
      <DialogoEntregar
        documento={documento}
        comentario={documento.comentarioInicial}
        aoFechar={fechar}
        aoSimular={props.aoSimular}
      />
    );
  }
  if (etapa === 'historico') {
    return <DialogoHistorico documento={documento} aoFechar={fechar} aoEmitirRevisao={props.aoSimular} />;
  }
  return null;
}
