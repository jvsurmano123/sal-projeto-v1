import type { InsumoDoCampo } from '@central/dominio';
import { NumeroComUnidade, cn } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import { NUMERO_COMPACTO } from './classesDeCampo.ts';
import { comSinal, diferencaDaContagem, type EntradaDaContagem } from './calculosDaContagem.ts';
import { AvisoDoLimite } from '../../../componentes/AvisoDoLimite.tsx';
import { marcasDoLimite } from '../../../componentes/limiteDoTexto.ts';

export type PropsLinhaDaContagem = {
  readonly insumo: InsumoDoCampo;
  readonly entrada: EntradaDaContagem;
  readonly contado: number | null;
  readonly aoMudar: (parte: Partial<EntradaDaContagem>) => void;
};

function MotivoDoAjuste({ insumo, entrada, aoMudar }: Omit<PropsLinhaDaContagem, 'contado'>) {
  const id = `motivo-${insumo.id}`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-base leading-5 font-semibold">
        Motivo do ajuste
      </label>
      <input
        id={id}
        {...marcasDoLimite(id, entrada.motivo)}
        value={entrada.motivo}
        onChange={({ target }) => {
          aoMudar({ motivo: target.value });
        }}
        placeholder="Ex.: 5 sacos molhados na chuva"
        className="h-12 border-2 border-input aria-invalid:border-destructive bg-card px-3 text-base leading-5 placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-none"
      />
      <AvisoDoLimite campoId={id} texto={entrada.motivo} />
    </div>
  );
}

export function LinhaDaContagem({ insumo, entrada, contado, aoMudar }: PropsLinhaDaContagem) {
  const diferenca = diferencaDaContagem(insumo, contado);
  const diverge = diferenca !== null && diferenca !== 0;
  return (
    <section
      aria-label={insumo.nome}
      className={cn(
        'flex flex-col gap-2 bg-card p-3',
        diverge
          ? 'border-2 border-status-warning'
          : diferenca === null
            ? 'border border-dashed border-input'
            : 'border border-border',
      )}
    >
      <p className="flex items-baseline justify-between gap-2">
        <span className="text-base leading-5 font-semibold">{insumo.nome}</span>
        {diverge ? (
          <span className="text-base leading-5 font-semibold tabular-nums text-status-warning">
            {comSinal(diferenca)}
          </span>
        ) : null}
        {diferenca === 0 ? (
          <span className="rounded-[3px] bg-status-ok-soft px-2 py-[3px] text-base leading-4 font-semibold text-status-ok">
            Bate
          </span>
        ) : null}
        {diferenca === null ? (
          <span className="shrink-0 text-base leading-5 whitespace-nowrap">não contado</span>
        ) : null}
      </p>
      <div className="flex items-end gap-2">
        <p className="flex min-w-0 flex-1 flex-col gap-1 text-base leading-5">
          No sistema
          <span className="flex h-12 items-center justify-end bg-secondary px-3 text-lg leading-5.5 tabular-nums">{`${numero(insumo.quilos, 1)} kg`}</span>
        </p>
        <NumeroComUnidade
          className={cn(NUMERO_COMPACTO, 'min-w-0 flex-1')}
          rotulo="Contado"
          unidade="kg"
          value={entrada.contado}
          onChange={({ target }) => {
            aoMudar({ contado: target.value });
          }}
        />
      </div>
      {diverge ? <MotivoDoAjuste insumo={insumo} entrada={entrada} aoMudar={aoMudar} /> : null}
    </section>
  );
}
