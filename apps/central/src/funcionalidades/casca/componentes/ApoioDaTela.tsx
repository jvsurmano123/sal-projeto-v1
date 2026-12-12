import { lazy, Suspense } from 'react';
import { useCasosDeUsoSeHouver } from '../../../app/ProvedorDeCasosDeUso';

const BotaoDeAjudaDaTela = lazy(async () => ({
  default: (await import('../../ajuda-da-tela')).BotaoDeAjudaDaTela,
}));

const BotaoReportarProblema = lazy(async () => ({
  default: (await import('../../reportar-problema')).BotaoReportarProblema,
}));

export function ApoioDaTela({ densidade }: { readonly densidade: 'escritorio' | 'campo' }) {
  if (useCasosDeUsoSeHouver() === null) return null;
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Suspense fallback={null}>
        <BotaoDeAjudaDaTela densidade={densidade} />
        <BotaoReportarProblema densidade={densidade} />
      </Suspense>
    </div>
  );
}
