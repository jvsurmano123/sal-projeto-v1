import type { SugestaoDaTelaDeRotina } from '@central/aplicacao';
import { DialogoComMotivo } from './DialogoSimples.tsx';

export const ESTA_CERTO = 'Está certo';
export const CORRIGIR = 'Corrigir outro valor';

export type DialogoDeSugestao = { readonly sugestao: SugestaoDaTelaDeRotina; readonly acao: string };

export function DialogoDaSugestao(props: {
  readonly dialogo: DialogoDeSugestao;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (motivo: string) => void;
}) {
  const corrigir = props.dialogo.acao === CORRIGIR;
  return (
    <DialogoComMotivo
      titulo={props.dialogo.acao}
      rotuloDoCampo={corrigir ? 'Valor correto' : 'Motivo (a regra não avisa de novo para este lote)'}
      textoDoBotao={corrigir ? 'Registrar correção' : 'Confirmar que está certo'}
      exigeMotivo="sim"
      mensagemDaFalta={corrigir ? 'Informe o valor correto' : 'Escreva o motivo'}
      aoFechar={props.aoFechar}
      aoConfirmar={props.aoConfirmar}
    >
      <p className="text-sm leading-5 text-foreground">{props.dialogo.sugestao.titulo}</p>
    </DialogoComMotivo>
  );
}
