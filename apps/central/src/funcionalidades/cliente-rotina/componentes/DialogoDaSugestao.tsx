import type { SugestaoDaTelaDeRotina } from '@central/aplicacao';
import { DialogoDeSacos } from './DialogoDeSacos.tsx';
import { DialogoComMotivo } from './DialogoSimples.tsx';

export const SUGERIR_CORRECAO = 'Sugerir correção';
export const SUGERIR_ANULAR = 'Sugerir anular o repetido';
export const DESCARTAR = 'Descartar';

export type DialogoDeSugestao = { readonly sugestao: SugestaoDaTelaDeRotina; readonly acao: string };

export function DialogoDaSugestao(props: {
  readonly dialogo: DialogoDeSugestao;
  readonly aoFechar: () => void;
  readonly aoSugerir: (sacos: number) => void;
  readonly aoDescartar: (motivo: string) => void;
}) {
  const titulo = <p className="text-sm leading-5 text-foreground">{props.dialogo.sugestao.titulo}</p>;
  if (props.dialogo.acao === SUGERIR_CORRECAO) {
    return (
      <DialogoDeSacos
        titulo="Sugerir a correção à fazenda"
        rotuloDosSacos="Sacos corretos"
        rotuloDoMotivo={null}
        textoDoBotao="Enviar à fazenda"
        aoFechar={props.aoFechar}
        aoConfirmar={(sacos) => {
          props.aoSugerir(sacos);
        }}
      >
        {titulo}
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          O admin ou o gerente da fazenda aceita ou recusa. Nada muda antes disso.
        </p>
      </DialogoDeSacos>
    );
  }
  return (
    <DialogoComMotivo
      titulo="Descartar a marca"
      rotuloDoCampo="Por que o lançamento está certo"
      textoDoBotao="Descartar"
      exigeMotivo="sim"
      aoFechar={props.aoFechar}
      aoConfirmar={props.aoDescartar}
    >
      {titulo}
    </DialogoComMotivo>
  );
}
