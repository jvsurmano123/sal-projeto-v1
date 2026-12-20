import type { SituacaoNaFila } from '@central/dominio';
import { cn } from '@central/ui';
import { Circle, CircleCheck, CircleX, Smartphone } from 'lucide-react';
import { numero } from '../../../componentes/formatos.ts';
import type { ItemDaRota } from './useRotaDoRetiro.ts';

type ItemResumo = { readonly parada: { readonly lancamentoId: string | null }; situacao: SituacaoNaFila | null };
type PropsLegenda = { readonly icone: typeof CircleCheck; readonly texto: string; readonly classe: string };

export function resumirRota(itens: ReadonlyArray<ItemResumo>) {
  const conta = (teste: (item: ItemResumo) => boolean) => itens.filter(teste).length;
  const noAparelho = conta(({ situacao }) => situacao === 'aguardando_envio');
  const falharam = conta(({ situacao }) => situacao === 'recusado' || situacao === 'rejeitado');
  const faltam = conta(({ parada }) => parada.lancamentoId === null);
  const enviados = itens.length - noAparelho - falharam - faltam;
  return { total: itens.length, enviados, noAparelho, falharam, faltam };
}

function Legenda({ icone: Icone, texto, classe }: PropsLegenda) {
  return (
    <span className={cn('flex items-center gap-1.5 text-base leading-5', classe)}>
      <Icone aria-hidden="true" size={18} strokeWidth={2} />
      {texto}
    </span>
  );
}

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
  const classeFalha = cn('text-status-danger', falharam > 0 && 'font-semibold');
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
        <span className="bg-status-ok" style={parte(enviados)} />
        <span className="border-l-2 border-card bg-status-offline" style={parte(noAparelho)} />
        <span className="border-l-2 border-card bg-status-danger" style={parte(falharam)} />
        <span className="border-l-2 border-foreground bg-card" style={parte(faltam)} />
      </div>
      <div role="group" aria-label={rotulo} className="flex flex-wrap gap-x-3.5 gap-y-1">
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
