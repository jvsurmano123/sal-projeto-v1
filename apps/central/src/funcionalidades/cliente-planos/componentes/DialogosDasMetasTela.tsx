import { DialogoDeEntregaDasMetas, DialogoDeMetaOpcional } from './DialogosDeMetas.tsx';

export type DialogoDasMetas = 'opcional' | 'entregar' | 'nenhum';

export function DialogosDasMetas(props: {
  readonly dialogo: DialogoDasMetas;
  readonly opcoes: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly aoFechar: () => void;
  readonly aoEscolherOpcional: (escolhida: { readonly id: string; readonly nome: string }) => void;
  readonly aoEntregar: () => void;
}) {
  if (props.dialogo === 'opcional') {
    return (
      <DialogoDeMetaOpcional
        opcoes={props.opcoes}
        aoFechar={props.aoFechar}
        aoConfirmar={(escolhida) => {
          if (escolhida !== undefined) props.aoEscolherOpcional(escolhida);
          props.aoFechar();
        }}
      />
    );
  }
  if (props.dialogo === 'entregar') {
    return <DialogoDeEntregaDasMetas aoFechar={props.aoFechar} aoConfirmar={props.aoEntregar} />;
  }
  return null;
}
