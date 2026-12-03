import type { InsumoDoCampo } from '@central/dominio';
import { NumeroComUnidade, cn } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import { comSinal, diferencaDaContagem, type EntradaDaContagem } from './calculosDaContagem.ts';

export type PropsLinhaDaContagem = {
  readonly insumo: InsumoDoCampo;
  readonly entrada: EntradaDaContagem;
  readonly contado: number | null;
  readonly aoMudar: (parte: Partial<EntradaDaContagem>) => void;
};

export function LinhaDaContagem({ insumo, entrada, contado, aoMudar }: PropsLinhaDaContagem) {
  const diferenca = diferencaDaContagem(insumo, contado);
  const diverge = diferenca !== null && diferenca !== 0;
  return (
    <section
      aria-label={insumo.nome}
      className={cn(
        'flex flex-col gap-3 border-2 bg-card p-3',
        diverge ? 'border-status-warning' : diferenca === null ? 'border-dashed border-input' : 'border-border',
      )}
    >
      <p className="flex items-baseline justify-between gap-2">
        <span className="text-lg leading-6 font-semibold">{insumo.nome}</span>
        {diverge ? (
          <span className="text-lg font-bold tabular-nums text-status-warning">{comSinal(diferenca)}</span>
        ) : null}
        {diferenca === 0 ? (
          <span className="rounded-[3px] bg-status-ok-soft px-2.5 py-1 text-base leading-4 font-semibold text-status-ok">
            Bate
          </span>
        ) : null}
        {diferenca === null ? <span className="text-base">não contado</span> : null}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <p className="flex flex-col gap-1 bg-secondary p-3 text-base leading-5">
          No sistema
          <span className="text-xl font-semibold tabular-nums">{`${numero(insumo.quilos, 1)} kg`}</span>
        </p>
        <NumeroComUnidade
          rotulo="Contado"
          unidade="kg"
          value={entrada.contado}
          onChange={({ target }) => {
            aoMudar({ contado: target.value });
          }}
        />
      </div>
      {diverge ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={`motivo-${insumo.id}`} className="text-lg leading-6 font-semibold">
            Motivo do ajuste
          </label>
          <input
            id={`motivo-${insumo.id}`}
            value={entrada.motivo}
            onChange={({ target }) => {
              aoMudar({ motivo: target.value });
            }}
            placeholder="Ex.: 5 sacos molhados na chuva"
            className="h-14 border-2 border-input bg-card px-3 text-lg focus-visible:border-foreground focus-visible:outline-none"
          />
        </div>
      ) : null}
    </section>
  );
}
