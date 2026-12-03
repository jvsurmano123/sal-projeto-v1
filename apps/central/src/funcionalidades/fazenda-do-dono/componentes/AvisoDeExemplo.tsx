import type { OrigemDaLeitura } from '../portas.ts';

export function AvisoDeExemplo(props: { readonly mensagem: string | null; readonly origem?: OrigemDaLeitura }) {
  if (props.mensagem === null) return null;
  const prefixo = props.origem === undefined || props.origem === 'exemplo' ? 'Exemplo: nada foi gravado. ' : '';
  return (
    <p
      role="status"
      className="border-l-3 border-status-info bg-status-info-soft p-3 text-sm leading-5 text-foreground"
    >
      {prefixo}
      {props.mensagem}
    </p>
  );
}
