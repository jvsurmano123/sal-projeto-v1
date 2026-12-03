import { NumeroComUnidade, cn } from '@central/ui';
import { Check } from 'lucide-react';

export type PropsReservatorioDoCocho = {
  readonly tem: boolean;
  readonly antes: string;
  readonly colocou: string;
  readonly aoMudarTem: (tem: boolean) => void;
  readonly aoMudarAntes: (texto: string) => void;
  readonly aoMudarColocou: (texto: string) => void;
};

type PropsDaOpcao = { readonly marcada: boolean; readonly rotulo: string; readonly aoEscolher: () => void };

function Opcao({ marcada, rotulo, aoEscolher }: PropsDaOpcao) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={marcada}
      onClick={aoEscolher}
      className={cn(
        'flex h-14 flex-1 items-center justify-center gap-2 border-2 text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
        marcada ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-foreground',
      )}
    >
      {marcada ? <Check aria-hidden="true" size={22} /> : null}
      {rotulo}
    </button>
  );
}

export function ReservatorioDoCocho(props: PropsReservatorioDoCocho) {
  const { tem, antes, colocou, aoMudarTem, aoMudarAntes, aoMudarColocou } = props;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-lg leading-6 font-semibold">Tem reservatório?</legend>
      <div role="radiogroup" aria-label="Tem reservatório?" className="flex">
        <Opcao
          marcada={tem}
          rotulo="Sim"
          aoEscolher={() => {
            aoMudarTem(true);
          }}
        />
        <Opcao
          marcada={!tem}
          rotulo="Não"
          aoEscolher={() => {
            aoMudarTem(false);
          }}
        />
      </div>
      {tem ? (
        <div className="grid grid-cols-2 gap-3">
          <NumeroComUnidade
            rotulo="Tinha antes"
            unidade="sacos"
            inputMode="numeric"
            value={antes}
            onChange={({ target }) => {
              aoMudarAntes(target.value);
            }}
          />
          <NumeroComUnidade
            rotulo="Colocou"
            unidade="sacos"
            inputMode="numeric"
            value={colocou}
            onChange={({ target }) => {
              aoMudarColocou(target.value);
            }}
          />
        </div>
      ) : null}
    </fieldset>
  );
}
