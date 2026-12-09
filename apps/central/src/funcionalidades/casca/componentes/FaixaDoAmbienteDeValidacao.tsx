import { FlaskConical } from 'lucide-react';
import { ambienteDeValidacao } from '../../../app/ambienteDoBuild.ts';

function Faixa() {
  return (
    <div
      role="status"
      className="flex min-h-10 shrink-0 items-center gap-2.5 border-b-2 border-status-info bg-status-info-soft px-3.5 py-2 font-body text-status-info"
    >
      <FlaskConical aria-hidden="true" size={18} strokeWidth={2} className="shrink-0" />
      <span className="text-sm leading-5 font-semibold">Ambiente de validação</span>
      <span className="grow" />
      <span className="text-sm leading-5 text-foreground">Dados de teste</span>
    </div>
  );
}

export function FaixaDoAmbienteDeValidacao() {
  return ambienteDeValidacao ? <Faixa /> : null;
}
