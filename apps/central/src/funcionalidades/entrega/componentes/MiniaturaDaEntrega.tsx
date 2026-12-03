import type { ResumoParaEntrega } from '@central/aplicacao';
import { LogoDaMaxima } from '../../acesso';
import { formatarDia } from '../textos.ts';

export function MiniaturaDaEntrega(props: { readonly titulo: string; readonly resumo: ResumoParaEntrega }) {
  const { resumo } = props;
  return (
    <figure
      aria-label="Capa do PDF"
      className="flex w-60 shrink-0 flex-col gap-2.5 border border-border bg-card p-4 shadow-flutuante"
    >
      <LogoDaMaxima className="h-[30px] w-auto self-start" />
      <div aria-hidden="true" className="h-px bg-border" />
      <p className="font-display text-lg leading-[22px] font-semibold text-foreground">{props.titulo}</p>
      <p className="text-xs leading-4 text-muted-foreground">
        {resumo.cliente} · {resumo.fazenda} · publicada por {resumo.publicadaPor} em {formatarDia(resumo.publicadaEm)}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-[3px]">
        <span className="h-1.5 bg-secondary" />
        <span className="h-1.5 bg-secondary" />
        <span className="h-1.5 w-[70%] bg-secondary" />
        <span className="mt-1 h-10 bg-secondary" />
      </div>
      <figcaption className="text-xs leading-4 text-muted-foreground">
        Rodapé em todas as páginas com a versão, a publicação e a geração
      </figcaption>
    </figure>
  );
}
