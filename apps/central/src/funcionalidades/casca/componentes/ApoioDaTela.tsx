import { useEffect, useState, type ComponentType } from 'react';
import { useCasosDeUsoSeHouver } from '../../../app/ProvedorDeCasosDeUso';

type Densidade = 'escritorio' | 'campo';

type BotoesDeApoio = {
  readonly Ajuda: ComponentType<{ readonly densidade: Densidade }>;
  readonly Reportar: ComponentType<{ readonly densidade: Densidade }>;
};

async function carregarBotoes(): Promise<BotoesDeApoio> {
  const [ajuda, reportar] = await Promise.all([import('../../ajuda-da-tela'), import('../../reportar-problema')]);
  return { Ajuda: ajuda.BotaoDeAjudaDaTela, Reportar: reportar.BotaoReportarProblema };
}

function useBotoesDeApoio(): BotoesDeApoio | null {
  const [botoes, setBotoes] = useState<BotoesDeApoio | null>(null);
  useEffect(() => {
    if (botoes !== null) return undefined;
    let ativo = true;
    const tentar = () => {
      carregarBotoes().then(
        (carregados) => {
          if (ativo) setBotoes(carregados);
        },
        () => undefined,
      );
    };
    tentar();
    window.addEventListener('online', tentar);
    return () => {
      ativo = false;
      window.removeEventListener('online', tentar);
    };
  }, [botoes]);
  return botoes;
}

export function ApoioDaTela({ densidade }: { readonly densidade: Densidade }) {
  const casosDeUso = useCasosDeUsoSeHouver();
  const botoes = useBotoesDeApoio();
  if (casosDeUso === null || botoes === null) return null;
  const { Ajuda, Reportar } = botoes;
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Ajuda densidade={densidade} />
      <Reportar densidade={densidade} />
    </div>
  );
}
