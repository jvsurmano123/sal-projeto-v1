import { CloudRain, Fence, Sprout, ChevronRight, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';

export const prancheta = 'T-550' as const;

const ITENS: ReadonlyArray<{
  readonly caminho: string;
  readonly rotulo: string;
  readonly detalhe: string;
  readonly icone: LucideIcon;
}> = [
  {
    caminho: 'avaliacao',
    rotulo: 'Avaliação de pasto',
    detalhe: 'Condição, invasoras, cerca, cocho e aguada',
    icone: Sprout,
  },
  { caminho: 'chuva', rotulo: 'Chuva', detalhe: 'Milímetros por pluviômetro', icone: CloudRain },
  { caminho: 'vedacao', rotulo: 'Vedação de pasto', detalhe: 'Pasto fora de uso por período', icone: Fence },
];

export function TelaMenuDoPasto() {
  const { fazendaId } = useFazendaNoCampo();
  return (
    <TelaDoCampo titulo="Pasto" subtitulo="O que vai lançar?">
      <nav aria-label="Lançamentos do pasto" className="flex flex-col gap-2">
        {ITENS.map(({ caminho, rotulo, detalhe, icone: Icone }) => (
          <Link
            key={caminho}
            to={`/campo/${fazendaId}/pasto/${caminho}`}
            className="flex min-h-18 items-center gap-3 border-2 border-foreground bg-card px-3 text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary"
          >
            <Icone aria-hidden="true" size={32} strokeWidth={2} className="shrink-0" />
            <span className="flex min-w-0 grow flex-col">
              <span className="text-lg leading-6 font-semibold">{rotulo}</span>
              <span className="text-base leading-5">{detalhe}</span>
            </span>
            <ChevronRight aria-hidden="true" size={24} className="shrink-0" />
          </Link>
        ))}
      </nav>
    </TelaDoCampo>
  );
}
