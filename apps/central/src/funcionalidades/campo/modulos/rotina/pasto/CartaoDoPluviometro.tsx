import { NumeroComUnidade, cn } from '@central/ui';
import { EyeOff } from 'lucide-react';
import { numero } from '../../../componentes/formatos.ts';
import { NUMERO_DE_CAMPO } from '../compartilhado/classes.ts';

export type Leitura = { readonly texto: string; readonly naoLido: boolean };

export const LEITURA_VAZIA: Leitura = { texto: '', naoLido: false };

type Props = {
  readonly nome: string;
  readonly totalDoMes: number;
  readonly leitura: Leitura;
  readonly aoMudar: (leitura: Leitura) => void;
};

export function CartaoDoPluviometro({ nome, totalDoMes, leitura, aoMudar }: Props) {
  return (
    <section aria-label={nome} className="flex flex-col gap-2 border-2 border-border bg-card p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{nome}</h2>
        <p className="text-base tabular-nums">{`Mês: ${numero(totalDoMes, 1)} mm`}</p>
      </div>
      <NumeroComUnidade
        rotulo={`Chuva em ${nome}`}
        unidade="mm"
        value={leitura.naoLido ? '' : leitura.texto}
        disabled={leitura.naoLido}
        onChange={(evento) => {
          aoMudar({ texto: evento.target.value, naoLido: false });
        }}
        className={NUMERO_DE_CAMPO}
      />
      <button
        type="button"
        aria-pressed={leitura.naoLido}
        onClick={() => {
          aoMudar({ texto: '', naoLido: !leitura.naoLido });
        }}
        className={cn(
          'flex min-h-12 items-center justify-center gap-2 border-2 border-input text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
          leitura.naoLido ? 'border-foreground bg-secondary' : 'bg-card',
        )}
      >
        <EyeOff aria-hidden="true" size={20} />
        Não lido
      </button>
    </section>
  );
}
