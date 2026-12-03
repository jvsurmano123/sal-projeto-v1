import type { SituacaoDoEnvio } from '../dados/useEnvio.ts';

export function AvisoDoEnvio({ situacao }: { readonly situacao: SituacaoDoEnvio }) {
  if (situacao.tipo === 'falhou') {
    return (
      <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
        {situacao.texto}
      </p>
    );
  }
  return (
    <p role="status" className="text-sm text-muted-foreground empty:hidden">
      {situacao.tipo === 'gravado' ? 'Gravado.' : ''}
    </p>
  );
}
