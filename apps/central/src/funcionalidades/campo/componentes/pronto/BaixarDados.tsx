import { cn } from '@central/ui';
import { CircleX, Download, LoaderCircle } from 'lucide-react';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { useFalhaAoBaixar } from '../../dados/useFalhaAoBaixar.ts';
import { dataDosDados } from '../prontidao.ts';

type VezDeBaixar = 'primeira' | 'de_novo';

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

const TAMANHO: Readonly<Record<VezDeBaixar, string>> = {
  primeira: 'min-h-18 text-xl leading-6',
  de_novo: 'min-h-14 text-[17px] leading-5.5',
};

const COR: Readonly<Record<VezDeBaixar, string>> = {
  primeira: 'bg-primary text-primary-foreground active:bg-success',
  de_novo: 'border-2 border-foreground bg-card text-foreground active:bg-secondary',
};

const ROTULO: Readonly<Record<VezDeBaixar, string>> = {
  primeira: 'Baixar dados de hoje',
  de_novo: 'Baixar de novo',
};

function rotuloDoBotao(vez: VezDeBaixar, situacao: 'livre' | 'baixando' | 'sem_sinal'): string {
  if (situacao === 'baixando') return 'Baixando…';
  return situacao === 'sem_sinal' ? 'Sem sinal: conecte para baixar' : ROTULO[vez];
}

function FalhaAoBaixar() {
  const { campo } = useFazendaNoCampo();
  const continuam = campo.baixadoEm === '' ? '' : ` Os dados de ${dataDosDados(campo)} continuam aqui.`;
  return (
    <p className="flex items-start gap-2 text-base leading-5 font-semibold text-status-danger">
      <CircleX aria-hidden="true" size={20} className="shrink-0" />
      <span>{`Não deu para baixar. Tente de novo.${continuam}`}</span>
    </p>
  );
}

export function BaixarDados({ vez }: { readonly vez: VezDeBaixar }) {
  const { online, envio, sincronizar } = useFazendaNoCampo();
  const { falhou, esquecerFalha } = useFalhaAoBaixar();
  const baixando = envio.tipo === 'enviando';
  const Icone = baixando ? LoaderCircle : Download;
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={!online && !baixando}
        aria-disabled={baixando}
        onClick={() => {
          if (baixando) return;
          esquecerFalha();
          void sincronizar();
        }}
        className={cn(
          'flex w-full items-center justify-center gap-2.5 px-3 font-semibold',
          FOCO,
          TAMANHO[vez],
          online || baixando ? COR[vez] : 'border-2 border-dashed border-input bg-secondary text-foreground',
        )}
      >
        <Icone aria-hidden="true" size={24} className={cn('shrink-0', baixando && 'motion-safe:animate-spin')} />
        {rotuloDoBotao(vez, baixando ? 'baixando' : online ? 'livre' : 'sem_sinal')}
      </button>
      <div role="status" aria-live="polite">
        {falhou && online ? <FalhaAoBaixar /> : null}
      </div>
    </div>
  );
}
