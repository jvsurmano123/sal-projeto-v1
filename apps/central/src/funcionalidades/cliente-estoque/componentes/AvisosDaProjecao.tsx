import type { DadosDaProjecaoDaTelaDeEstoque } from '@central/aplicacao';

function ListaDeAvisos(props: { readonly titulo: string; readonly itens: readonly string[] }) {
  if (props.itens.length === 0) return null;
  return (
    <section aria-label={props.titulo} className="flex flex-col gap-1 border border-border bg-card p-4">
      <h3 className="text-sm leading-5 font-semibold text-foreground">{props.titulo}</h3>
      <ul className="flex flex-col gap-1 text-[13px] leading-[18px] text-muted-foreground">
        {props.itens.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

export function AvisosDaProjecao({ conteudo }: { readonly conteudo: DadosDaProjecaoDaTelaDeEstoque }) {
  return (
    <>
      <ListaDeAvisos titulo="Fora da conta" itens={conteudo.fontesForaDaConta} />
      <ListaDeAvisos titulo="Sem conversão para kg (dose em ml ou por animal)" itens={conteudo.semConversao} />
    </>
  );
}
