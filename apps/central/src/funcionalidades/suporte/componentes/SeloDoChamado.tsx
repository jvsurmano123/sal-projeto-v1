import type { SituacaoDoChamado } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { CircleCheck, CircleDot } from 'lucide-react';

export function SeloDoChamado({ situacao }: { readonly situacao: SituacaoDoChamado }) {
  return situacao === 'aberto' ? (
    <SeloDeStatus estado="warning" palavra="Aberto" icone={CircleDot} />
  ) : (
    <SeloDeStatus estado="ok" palavra="Respondido" icone={CircleCheck} />
  );
}
