import { BotaoDeCampo } from '@central/ui';
import { BookOpen, FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { EstadoSemSinal, MarcaDeLeitura, PassosDoGuia, VideoDoGuia } from './BlocosDoComoFazer.tsx';
import { GUIAS_DE_EXEMPLO, type GuiaDeExemplo } from './guias.ts';

export const prancheta = 'T-591' as const;

type Leitura = { readonly guiaId: string; readonly marcado: boolean; readonly confirmada: boolean };

function leituraDoGuia(leitura: Leitura | null, guia: GuiaDeExemplo | undefined): Leitura | null {
  return leitura !== null && leitura.guiaId === guia?.id ? leitura : null;
}

function SeloDeExemplo() {
  return (
    <p className="flex w-fit items-center gap-1.5 rounded-[3px] border border-dashed border-status-estimated bg-status-estimated-soft px-2.5 py-1 text-base font-semibold text-status-estimated">
      <FlaskConical aria-hidden="true" size={16} />
      Dados de exemplo
    </p>
  );
}

function RodapeDaLeitura({ atual, aoConfirmar }: { readonly atual: Leitura | null; readonly aoConfirmar: () => void }) {
  return (
    <div className="border-t border-border bg-card px-4 pt-3 pb-4 font-body">
      <BotaoDeCampo
        {...(atual?.marcado === true ? {} : { oQueFalta: 'Marque “Li e entendi”' })}
        {...(atual?.confirmada === true ? { confirmacao: 'Leitura confirmada' } : {})}
        onClick={aoConfirmar}
      >
        Confirmar leitura
      </BotaoDeCampo>
    </div>
  );
}

type PropsDaLista = {
  readonly online: boolean;
  readonly escolhido: string | undefined;
  readonly aoEscolher: (id: string) => void;
};

function ListaDeGuias({ online, escolhido, aoEscolher }: PropsDaLista) {
  return (
    <ul aria-label="Guias" className="flex flex-col gap-2">
      {GUIAS_DE_EXEMPLO.map(({ id, titulo, duracao }) => (
        <li key={id}>
          <button
            type="button"
            disabled={!online}
            aria-pressed={escolhido === id}
            onClick={() => {
              aoEscolher(id);
            }}
            className="flex min-h-16 w-full items-center gap-3 border-2 border-foreground bg-card px-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary disabled:cursor-not-allowed disabled:border-dashed disabled:border-input disabled:bg-secondary"
          >
            <BookOpen aria-hidden="true" size={24} className="shrink-0" />
            <span className="flex min-w-0 grow flex-col">
              <span className="text-lg leading-6 font-semibold">{titulo}</span>
              <span className="text-base">{online ? duracao : 'só online'}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

type PropsDoGuia = {
  readonly guia: GuiaDeExemplo;
  readonly marcado: boolean;
  readonly aoAlternar: () => void;
};

function GuiaAberto({ guia, marcado, aoAlternar }: PropsDoGuia) {
  return (
    <>
      <VideoDoGuia duracao={guia.duracao} />
      <PassosDoGuia guia={guia} />
      <MarcaDeLeitura marcado={marcado} aoAlternar={aoAlternar} />
      <p className="text-base leading-5">A Máxima e o gerente veem quem já leu. Conta no índice de execução.</p>
    </>
  );
}

export function TelaComoFazer() {
  const { online } = useFazendaNoCampo();
  const [escolhido, setEscolhido] = useState(GUIAS_DE_EXEMPLO[0]?.id);
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const guia = GUIAS_DE_EXEMPLO.find(({ id }) => id === escolhido);
  const atual = leituraDoGuia(leitura, guia);
  const aberto = online ? guia : undefined;

  return (
    <TelaDoCampo
      titulo={aberto === undefined ? 'Como fazer' : `Como fazer · ${aberto.assunto}`}
      subtitulo={aberto === undefined ? 'Passo a passo da Máxima' : aberto.referencia}
      rodape={
        aberto === undefined ? undefined : (
          <RodapeDaLeitura
            atual={atual}
            aoConfirmar={() => {
              setLeitura({ guiaId: aberto.id, marcado: true, confirmada: true });
            }}
          />
        )
      }
    >
      <SeloDeExemplo />
      {aberto === undefined ? (
        <EstadoSemSinal />
      ) : (
        <GuiaAberto
          guia={aberto}
          marcado={atual?.marcado === true}
          aoAlternar={() => {
            setLeitura({ guiaId: aberto.id, marcado: atual?.marcado !== true, confirmada: false });
          }}
        />
      )}
      <ListaDeGuias online={online} escolhido={escolhido} aoEscolher={setEscolhido} />
    </TelaDoCampo>
  );
}
