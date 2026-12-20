import type { CochoJaLancado } from '@central/dominio';
import { cn } from '@central/ui';
import { Check, TriangleAlert } from 'lucide-react';
import { useId } from 'react';
import { sacosPorExtenso } from './numeros.ts';
import { MOTIVO_PARA_NAO_CORRIGIR, textoDoAviso, type EscolhaNoCocho } from './textosDoCochoJaLancado.ts';

type PropsDaOpcao = {
  readonly marcada: boolean;
  readonly rotulo: string;
  readonly detalhe: string;
  readonly aoEscolher: () => void;
  readonly bloqueio?: { readonly id: string; readonly motivo: string } | undefined;
};

function OpcaoDoCocho({ marcada, rotulo, detalhe, aoEscolher, bloqueio }: PropsDaOpcao) {
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        role="radio"
        aria-checked={marcada}
        disabled={bloqueio !== undefined}
        {...(bloqueio === undefined ? {} : { 'aria-describedby': bloqueio.id })}
        onClick={aoEscolher}
        className={cn(
          'flex min-h-14 items-center gap-3 rounded-none border-2 px-4 py-2 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground',
          marcada ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-foreground',
        )}
      >
        {marcada ? <Check aria-hidden="true" size={20} strokeWidth={2.5} className="shrink-0" /> : null}
        <span className="flex flex-col">
          <span className="text-[17px] leading-6 font-semibold">{rotulo}</span>
          <span className="text-base leading-5">{detalhe}</span>
        </span>
      </button>
      {bloqueio === undefined ? null : (
        <p id={bloqueio.id} className="text-base leading-5 text-muted-foreground">
          {bloqueio.motivo}
        </p>
      )}
    </div>
  );
}

export function EscolhaDoCochoJaLancado({
  jaLancado,
  fuso,
  sacos,
  escolha,
  aoEscolher,
}: {
  readonly jaLancado: CochoJaLancado;
  readonly fuso: string;
  readonly sacos: number | null;
  readonly escolha: EscolhaNoCocho | null;
  readonly aoEscolher: (escolha: EscolhaNoCocho) => void;
}) {
  const idDoMotivo = useId();
  const { ultimo, naoPodeCorrigir } = jaLancado;
  const textoQuantidade = sacos === null ? 'a quantidade informada' : sacosPorExtenso(sacos);
  return (
    <section aria-label="Cocho já lançado hoje" className="flex flex-col gap-3">
      <p
        role="status"
        className="flex items-start gap-2 rounded-none border-2 border-status-warning bg-status-warning-soft p-3 text-base leading-5"
      >
        <TriangleAlert aria-hidden="true" size={20} className="shrink-0 text-status-warning" />
        <span>
          <span className="font-bold">Atenção: </span>
          {textoDoAviso(jaLancado, fuso)}
        </span>
      </p>
      <div role="radiogroup" aria-label="O que é este lançamento?" className="flex flex-col gap-2">
        <OpcaoDoCocho
          marcada={escolha === 'segunda'}
          rotulo="Segunda distribuição"
          detalhe={`Soma ${textoQuantidade} ao que já foi lançado.`}
          aoEscolher={() => {
            aoEscolher('segunda');
          }}
        />
        <OpcaoDoCocho
          marcada={escolha === 'corrigir'}
          rotulo="Corrigir a anterior"
          detalhe={`Troca os ${sacosPorExtenso(ultimo.sacos)} do último lançamento por ${textoQuantidade}.`}
          aoEscolher={() => {
            aoEscolher('corrigir');
          }}
          bloqueio={
            naoPodeCorrigir === null ? undefined : { id: idDoMotivo, motivo: MOTIVO_PARA_NAO_CORRIGIR[naoPodeCorrigir] }
          }
        />
      </div>
    </section>
  );
}
