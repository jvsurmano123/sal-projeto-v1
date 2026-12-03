import { SeloDeStatus } from '@central/ui';
import { Repeat } from 'lucide-react';
import type { SituacaoDaCarga } from '../tipos.ts';

export function SeloDaCarga({ situacao }: { readonly situacao: SituacaoDaCarga }) {
  if (situacao === 'sobrecarga') return <SeloDeStatus estado="warning" palavra="Sobrecarga" />;
  if (situacao === 'critico') return <SeloDeStatus estado="danger" />;
  if (situacao === 'sem_base') return <SeloDeStatus estado="estimated" palavra="Sem base" />;
  if (situacao === 'troca_temporaria') return <SeloDeStatus estado="info" palavra="Troca temporária" icone={Repeat} />;
  return <SeloDeStatus estado="ok" />;
}
