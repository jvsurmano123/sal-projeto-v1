import { Botao } from '@central/ui';

export type ItemDaLista = { readonly id: string; readonly titulo: string; readonly detalhe: string | null };

export function ListaDeItens(props: {
  readonly rotulo: string;
  readonly vazio: string;
  readonly itens: readonly ItemDaLista[];
  readonly aoEditar: (id: string) => void;
  readonly aoInativar: (id: string) => void;
}) {
  if (props.itens.length === 0) return <p className="text-sm leading-5 text-muted-foreground">{props.vazio}</p>;
  return (
    <ul aria-label={props.rotulo} className="flex flex-col divide-y divide-border border border-border">
      {props.itens.map((item) => (
        <li key={item.id} className="flex min-h-11 items-center justify-between gap-3 px-3 py-2 text-sm">
          <span className="flex flex-col">
            <strong className="font-medium text-foreground">{item.titulo}</strong>
            {item.detalhe === null ? null : <span className="text-[13px] text-muted-foreground">{item.detalhe}</span>}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <Botao
              variante="texto"
              className="h-6"
              onClick={() => {
                props.aoEditar(item.id);
              }}
            >
              Editar
            </Botao>
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <Botao
              variante="texto"
              className="h-6"
              onClick={() => {
                props.aoInativar(item.id);
              }}
            >
              Inativar
            </Botao>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function RodapeDaGaveta(props: { readonly aoFechar: () => void }) {
  return (
    <Botao variante="secundario" onClick={props.aoFechar}>
      Fechar
    </Botao>
  );
}
