import { cn } from '@central/ui';
import { MapPin, TriangleAlert } from 'lucide-react';
import type { ValoresDoCocho } from './fatoDaDistribuicao.ts';
import { ReservatorioDoCocho } from './ReservatorioDoCocho.tsx';

export type PropsCamposDoCocho = {
  readonly valores: ValoresDoCocho;
  readonly aoMudar: (parte: Partial<ValoresDoCocho>) => void;
};

function ProblemaNoCocho({ valores, aoMudar }: PropsCamposDoCocho) {
  return (
    <>
      <button
        type="button"
        aria-pressed={valores.cochoRuim}
        onClick={() => {
          aoMudar({ cochoRuim: !valores.cochoRuim });
        }}
        className={cn(
          'flex h-14 items-center justify-center gap-2 border-2 text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
          valores.cochoRuim
            ? 'border-status-warning bg-status-warning-soft text-status-warning'
            : 'border-input bg-card',
        )}
      >
        <TriangleAlert aria-hidden="true" size={22} />
        {valores.cochoRuim ? 'Problema no cocho reportado' : 'Reportar problema no cocho'}
      </button>
      <p className="-mt-2 text-base leading-6">Só se tiver: quebrado, molhado, sujo, reservatório vazando.</p>
    </>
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
        <label htmlFor="observacao-do-cocho" className="text-lg leading-6 font-semibold">
          Observação <span className="font-normal">(se quiser)</span>
        </label>
        <textarea
          id="observacao-do-cocho"
          rows={3}
          value={valores.observacao}
          onChange={({ target }) => {
            aoMudar({ observacao: target.value });
          }}
          placeholder="Ex.: falta de acesso, porteira fechada..."
          className="min-h-24 border-2 border-input bg-card p-3 text-base leading-6 focus-visible:border-foreground focus-visible:outline-none"
        />
      </div>
      <p className="flex items-start gap-2 bg-secondary p-3 text-base leading-5">
        <MapPin aria-hidden="true" size={20} className="mt-0.5 shrink-0" />A localização é guardada ao salvar. Fique
        perto do cocho.
      </p>
    </>
  );
}
