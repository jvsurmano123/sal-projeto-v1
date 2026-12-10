import type { OrigemDosDados } from '../tipos.ts';

export function AvisoDeExemplo({
  mensagem,
  origem,
}: {
  readonly mensagem: string | null;
  readonly origem?: OrigemDosDados;
}) {
  if (mensagem === null) return null;
  const prefixo = origem === undefined || origem === 'exemplo' ? 'Exemplo: nada foi gravado. ' : '';
  return (
    <p
      role="status"
      className="border-l-3 border-status-info bg-status-info-soft p-3 text-sm leading-5 text-foreground"
    >
      {prefixo}
      {mensagem}
    </p>
  );
}
