import type { DocumentoDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { DialogoAprovacao } from './DialogoAprovacao.tsx';
import { DialogoEntregar } from './DialogoEntregar.tsx';
import { DialogoHistorico } from './DialogoHistorico.tsx';
import { DialogoPublicar } from './DialogoPublicar.tsx';

export type EtapaDoDocumento = 'nenhuma' | 'publicar' | 'aprovacao' | 'entregar' | 'historico';

export function DialogosDoDocumento(props: {
  readonly etapa: EtapaDoDocumento;
  readonly documento: DocumentoDoFechamentoDaTelaDeNutricao;
  readonly gravando: 'sim' | 'nao';
  readonly erro: string | null;
  readonly aoIrPara: (etapa: EtapaDoDocumento) => void;
  readonly aoPublicar: () => Promise<boolean>;
  readonly aoConcluirEntrega: () => void;
}) {
  const { etapa, documento } = props;
  const fechar = () => {
    props.aoIrPara('nenhuma');
  };
  if (etapa === 'publicar') {
    return (
      <DialogoPublicar
        documento={documento}
        gravando={props.gravando}
        erro={props.erro}
        aoVoltar={fechar}
        aoPublicar={() => {
          void props.aoPublicar().then((publicou) => {
            if (publicou) {
              props.aoIrPara(documento.consultorMarcado === 'sim' ? 'aprovacao' : 'entregar');
            }
          });
        }}
      />
    );
  }
  if (etapa === 'aprovacao') {
    return <DialogoAprovacao documento={documento} aoFechar={fechar} />;
  }
  if (etapa === 'entregar') {
    return (
      <DialogoEntregar
        documento={documento}
        comentario={documento.comentarioInicial}
        aoFechar={() => {
          fechar();
          props.aoConcluirEntrega();
        }}
      />
    );
  }
  if (etapa === 'historico') {
    return <DialogoHistorico documento={documento} aoFechar={fechar} />;
  }
  return null;
}
