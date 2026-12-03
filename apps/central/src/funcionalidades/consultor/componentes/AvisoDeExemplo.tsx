export function AvisoDeExemplo({ mensagem }: { readonly mensagem: string | null }) {
  if (mensagem === null) return null;
  return (
    <p
      role="status"
      className="border-l-3 border-status-info bg-status-info-soft p-3 text-sm leading-5 text-foreground"
    >
      Exemplo: nada foi gravado. {mensagem}
    </p>
  );
}
