import { cn } from '@central/ui';
import { MapPin, TriangleAlert } from 'lucide-react';
import type { ValoresDoCocho } from './fatoDaDistribuicao.ts';
import { ReservatorioDoCocho } from './ReservatorioDoCocho.tsx';
import { AvisoDoLimite } from '../../../componentes/AvisoDoLimite.tsx';
import { marcasDoLimite } from '../../../componentes/limiteDoTexto.ts';

export type PropsCamposDoCocho = {
  readonly valores: ValoresDoCocho;
  readonly aoMudar: (parte: Partial<ValoresDoCocho>) => void;
};

function ProblemaNoCocho({ valores, aoMudar }: PropsCamposDoCocho) {
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        aria-pressed={valores.cochoRuim}
        onClick={() => {
          aoMudar({ cochoRuim: !valores.cochoRuim });
        }}
        className={cn(
          'flex h-14 items-center justify-center gap-2.5 border-2 text-[17px] font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
          valores.cochoRuim
            ? 'border-status-warning bg-status-warning-soft text-status-warning'
            : 'border-input bg-card',
        )}
      >
        <TriangleAlert aria-hidden="true" size={22} />
        {valores.cochoRuim ? 'Problema no cocho reportado' : 'Reportar problema no cocho'}
      </button>
      <p className="text-base leading-5.5">Só se tiver: quebrado, molhado, sujo, reservatório vazando.</p>
    </div>
  );
}

export function CamposDoCocho({ valores, aoMudar }: PropsCamposDoCocho) {
  return (
    <>
      <ProblemaNoCocho valores={valores} aoMudar={aoMudar} />
      <ReservatorioDoCocho
        tem={valores.tem}
        antes={valores.antes}
        colocou={valores.colocou}
        aoMudarTem={(tem) => {
          aoMudar({ tem });
        }}
        aoMudarAntes={(antes) => {
          aoMudar({ antes });
        }}
        aoMudarColocou={(colocou) => {
          aoMudar({ colocou });
        }}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor="observacao-do-cocho" className="text-base leading-5 font-semibold">
          Observação <span className="font-normal">(se quiser)</span>
        </label>
        <textarea
          id="observacao-do-cocho"
          rows={2}
          {...marcasDoLimite('observacao-do-cocho', valores.observacao)}
          value={valores.observacao}
          onChange={({ target }) => {
            aoMudar({ observacao: target.value });
          }}
          placeholder="Ex.: falta de acesso, porteira fechada…"
          className="min-h-18 resize-none border-2 border-input aria-invalid:border-destructive bg-card px-3.5 py-3 text-base leading-5.5 placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-none"
        />
        <AvisoDoLimite campoId="observacao-do-cocho" texto={valores.observacao} />
      </div>
      <p className="flex items-start gap-2 bg-secondary p-3 text-base leading-5">
        <MapPin aria-hidden="true" size={20} className="mt-0.5 shrink-0" />A localização é guardada ao salvar. Fique
        perto do cocho.
      </p>
    </>
  );
}
