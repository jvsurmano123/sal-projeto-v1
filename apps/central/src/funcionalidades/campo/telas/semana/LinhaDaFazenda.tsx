import { cn } from '@central/ui';
import { Check } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { diaCurto } from '../../componentes/formatos.ts';
import { fusoDoCelular, type FazendaNoCelular } from './dadosDaSemana.ts';

type Props = {
  readonly fazenda: FazendaNoCelular;
  readonly marcada: 'sim' | 'nao';
  readonly aoMarcar: () => void;
};

function horaCurta(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function Situacao({ fazenda, marcada }: Pick<Props, 'fazenda' | 'marcada'>) {
  if (fazenda.baixadaEm !== null) {
    return (
      <span className="text-base font-semibold text-status-ok">{`✓ No aparelho · ${horaCurta(fazenda.baixadaEm)}`}</span>
    );
  }
  return marcada === 'sim' ? (
    <span className="text-base font-semibold text-status-info">Vai baixar</span>
  ) : (
    <span className="text-base text-muted-foreground">Fica fora do celular</span>
  );
}

function AbrirVisita({ fazenda }: { readonly fazenda: FazendaNoCelular }) {
  const navegar = useNavigate();
  const { prepararVisitaSemDados } = useCasosDoCampo();
  return (
    <button
      type="button"
      onClick={() => {
        void prepararVisitaSemDados({ fazendaId: fazenda.id, nome: fazenda.nome, fuso: fusoDoCelular() }).then(() =>
          navegar(`/campo/${fazenda.id}/visita`),
        );
      }}
      className="flex h-12 items-center justify-center border-2 border-foreground bg-card text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary"
    >
      {fazenda.baixadaEm === null ? 'Abrir visita mesmo assim' : 'Abrir visita'}
    </button>
  );
}

export function LinhaDaFazenda({ fazenda, marcada, aoMarcar }: Props) {
  const visita = fazenda.proximaVisita;
  return (
    <li
      className={cn(
        'flex flex-col gap-3 bg-card p-4',
        marcada === 'sim' ? 'border-2 border-primary' : 'border-2 border-input',
      )}
    >
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={marcada === 'sim'} onChange={aoMarcar} className="peer sr-only" />
        <span
          aria-hidden="true"
          className={cn(
            'flex size-8 shrink-0 items-center justify-center border-2 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foreground',
            marcada === 'sim' ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card',
          )}
        >
          {marcada === 'sim' ? <Check size={20} strokeWidth={3} /> : null}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-lg leading-6 font-semibold">{fazenda.nome}</span>
          <span className="text-base leading-5">
            {visita === null ? 'sem visita marcada no aparelho' : `${diaCurto(visita.dia)} · ${visita.objetivo}`}
          </span>
          <Situacao fazenda={fazenda} marcada={marcada} />
        </span>
      </label>
      {fazenda.baixadaEm === null ? (
        <p className="text-base leading-6">
          Dá para abrir a visita: GPS, fotos, observações e km ficam no celular. Lotes, cochos e roteiro só aparecem
          quando sincronizar.
        </p>
      ) : null}
      <AbrirVisita fazenda={fazenda} />
    </li>
  );
}
