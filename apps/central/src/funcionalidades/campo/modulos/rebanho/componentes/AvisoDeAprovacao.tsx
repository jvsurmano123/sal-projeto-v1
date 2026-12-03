import type { DecisaoDeAutorizacao } from '@central/dominio';
import { AvisoDoRebanho } from './AvisoDoRebanho.tsx';

export function AvisoDeAprovacao({ decisao }: { readonly decisao: DecisaoDeAutorizacao | null }) {
  if (decisao !== 'pode_com_aprovacao') return null;
  return (
    <AvisoDoRebanho tom="atencao">
      <strong>Precisa de aprovação.</strong> O dono confere este lançamento antes de ele valer.
    </AvisoDoRebanho>
  );
}
