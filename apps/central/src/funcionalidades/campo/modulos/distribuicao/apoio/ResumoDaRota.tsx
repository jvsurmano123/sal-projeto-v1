import { cn } from '@central/ui';
import { Circle, CircleCheck, CircleX, Smartphone } from 'lucide-react';
import { numero } from '../../../componentes/formatos.ts';
import { deuProblema, estaNoAparelho, foiLancada, type ItemDaRota, type SituacaoDoItem } from './useRotaDoRetiro.ts';

type Balde = 'enviados' | 'noAparelho' | 'falharam' | 'faltam';
type PropsLegenda = { readonly icone: typeof CircleCheck; readonly texto: string; readonly classe: string };

// Cada item cai em um único balde: a soma dos 4 é sempre o total.
function baldeDoItem(item: SituacaoDoItem): Balde {
  if (deuProblema(item)) return 'falharam';
  if (!foiLancada(item)) return 'faltam';
  return estaNoAparelho(item) ? 'noAparelho' : 'enviados';
}

export function resumirRota(itens: ReadonlyArray<SituacaoDoItem>) {
  const contagem = { enviados: 0, noAparelho: 0, falharam: 0, faltam: 0 };
  for (const item of itens) contagem[baldeDoItem(item)] += 1;
  return { total: itens.length, ...contagem };
}

function Legenda({ icone: Icone, texto, classe }: PropsLegenda) {
  return (
    <span className={cn('flex items-center gap-1.5 text-base leading-5', classe)}>
      <Icone aria-hidden="true" size={18} strokeWidth={2} />
      {texto}
    </span>
  );
}

const HACHURA =
  'bg-status-danger bg-[image:repeating-linear-gradient(135deg,var(--color-card)_0_2px,transparent_2px_6px)]';
const SECAO = '-mx-4 -mt-4 flex flex-col gap-2 border-b border-border bg-card px-4 pt-4 pb-3.5';
const BOTAO_FALHA =
  'min-h-12 self-start text-base leading-5 font-semibold text-status-danger underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground';

export function ResumoDaRota({
  itens,
  aoVerFalhas,
}: {
  readonly itens: ReadonlyArray<ItemDaRota>;
  readonly aoVerFalhas?: () => void;
}) {
  const { total, enviados, noAparelho, falharam, faltam } = resumirRota(itens);
  const parte = (quantidade: number) => ({
    width: `${String(total === 0 ? 0 : (quantidade / total) * 100)}%`,
    minWidth: quantidade > 0 ? 4 : 0,
  });
  const textoFalha = `${numero(falharam)} ${falharam === 1 ? 'falhou' : 'falharam'}`;
  const textoFalta = `${numero(faltam)} ${faltam === 1 ? 'falta' : 'faltam'}`;
  const classeFalha = falharam > 0 ? 'font-semibold text-status-danger' : 'text-foreground';
  const segmentos = [
    { classe: 'border-card bg-status-ok', quantidade: enviados },
    { classe: 'border-card bg-status-offline', quantidade: noAparelho },
    { classe: cn('border-card', HACHURA), quantidade: falharam },
    { classe: 'border-foreground bg-card', quantidade: faltam },
  ].filter(({ quantidade }) => quantidade > 0);
  const rotulo = `Rota de hoje: ${numero(enviados)} enviados, ${numero(noAparelho)} no aparelho, ${textoFalha}, ${textoFalta}`;
  return (
    <section aria-label="Resumo da rota" className={SECAO}>
      <p className="flex items-baseline justify-between">
        <span className="text-base leading-5 font-semibold">Rota de hoje</span>
        <span>
          <span className="text-2xl leading-7 font-bold tabular-nums">{numero(enviados + noAparelho)}</span>
          <span className="text-base font-medium"> de {numero(total)} lançados</span>
        </span>
      </p>
      <div className="flex h-3 overflow-hidden border border-foreground bg-card" aria-hidden="true">
        {segmentos.map(({ classe, quantidade }, indice) => (
          <span key={classe} className={cn(classe, indice > 0 && 'border-l-2')} style={parte(quantidade)} />
        ))}
      </div>
      <div role="group" aria-label={rotulo} className="grid grid-cols-2 gap-x-3.5 gap-y-1">
        <Legenda icone={CircleCheck} texto={`${numero(enviados)} enviados`} classe="text-status-ok" />
        <Legenda icone={Smartphone} texto={`${numero(noAparelho)} no aparelho`} classe="text-status-offline" />
        <Legenda icone={CircleX} texto={textoFalha} classe={classeFalha} />
        <Legenda icone={Circle} texto={textoFalta} classe="text-foreground" />
      </div>
      {falharam > 0 && aoVerFalhas !== undefined ? (
        <button type="button" onClick={aoVerFalhas} className={BOTAO_FALHA}>
          Ver o que falhou
        </button>
      ) : null}
    </section>
  );
}
