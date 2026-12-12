import { useCasosDeUsoSeHouver } from '../../../app/ProvedorDeCasosDeUso';
import { BotaoDeAjudaDaTela } from '../../ajuda-da-tela';
import { BotaoReportarProblema } from '../../reportar-problema';

export function ApoioDaTela({ densidade }: { readonly densidade: 'escritorio' | 'campo' }) {
  if (useCasosDeUsoSeHouver() === null) return null;
  return (
    <div className="flex shrink-0 items-center gap-2">
      <BotaoDeAjudaDaTela densidade={densidade} />
      <BotaoReportarProblema densidade={densidade} />
    </div>
  );
}
