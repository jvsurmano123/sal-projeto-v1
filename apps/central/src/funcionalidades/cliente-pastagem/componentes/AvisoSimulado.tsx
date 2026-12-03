export const TEXTO_SIMULADO = 'Simulado: nada foi gravado (dados de exemplo)';

export function AvisoSimulado({ ativo }: { readonly ativo: 'sim' | 'nao' }) {
  if (ativo === 'nao') return null;
  return (
    <p
      role="status"
      className="border border-dashed border-muted-foreground bg-secondary px-3 py-2 text-sm text-foreground"
    >
      {TEXTO_SIMULADO}
    </p>
  );
}
