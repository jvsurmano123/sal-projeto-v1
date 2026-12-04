import { BotaoDeCampo } from '@central/ui';
import { BookOpen } from 'lucide-react';
import { useState } from 'react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { EstadoSemSinal, MarcaDeLeitura, PassosDoGuia, VideoDoGuia } from './BlocosDoComoFazer.tsx';
import type { GuiaDeExemplo } from './guias.ts';
import { useGuiasDoCampo } from './useGuiasDoCampo.ts';

export const prancheta = 'T-591' as const;

type Leitura = { readonly guiaId: string; readonly marcado: boolean; readonly confirmada: boolean };

function leituraDoGuia(leitura: Leitura | null, guia: GuiaDeExemplo | undefined): Leitura | null {
  return leitura !== null && leitura.guiaId === guia?.id ? leitura : null;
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
  readonly guias: ReadonlyArray<GuiaDeExemplo>;
  readonly escolhido: string | undefined;
  readonly aoEscolher: (id: string) => void;
};

function ListaDeGuias({ online, guias, escolhido, aoEscolher }: PropsDaLista) {
  return (
    <ul aria-label="Guias" className="flex flex-col gap-2">
      {guias.map(({ id, titulo, duracao }) => (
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
              <span className="text-base">{online ? (duracao === '' ? 'POP' : duracao) : 'só online'}</span>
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
      {guia.duracao === '' ? null : <VideoDoGuia duracao={guia.duracao} />}
      <PassosDoGuia guia={guia} />
      <MarcaDeLeitura marcado={marcado} aoAlternar={aoAlternar} />
      <p className="text-base leading-5">A Máxima e o gerente veem quem já leu. Conta no índice de execução.</p>
    </>
  );
}

export function TelaComoFazer() {
  const { online } = useFazendaNoCampo();
  const { guias, carregando } = useGuiasDoCampo(online ? 'online' : 'offline');
  const [escolhido, setEscolhido] = useState<string | undefined>(undefined);
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const escolhidoAgora = escolhido ?? guias[0]?.id;
  const guia = guias.find(({ id }) => id === escolhidoAgora);
  const atual = leituraDoGuia(leitura, guia);
  const lista = <ListaDeGuias online={online} guias={guias} escolhido={escolhidoAgora} aoEscolher={setEscolhido} />;
  if (!online) {
    return (
      <TelaDoCampo titulo="Como fazer" subtitulo="Passo a passo da Máxima">
        <EstadoSemSinal />
      </TelaDoCampo>
    );
  }
  if (carregando) {
    return (
      <TelaDoCampo titulo="Como fazer" subtitulo="Passo a passo da Máxima">
        <EstadoDoCampo icone={BookOpen} titulo="Carregando os POPs">
          Buscando a versão vigente no banco.
        </EstadoDoCampo>
      </TelaDoCampo>
    );
  }
  if (guia === undefined) {
    return (
      <TelaDoCampo titulo="Como fazer" subtitulo="Passo a passo da Máxima">
        <EstadoDoCampo icone={BookOpen} titulo="Nenhum POP cadastrado">
          Quando o consultor publicar um POP ou guia, ele aparece aqui.
        </EstadoDoCampo>
      </TelaDoCampo>
    );
  }
  return (
    <TelaDoCampo
      titulo={`Como fazer · ${guia.assunto}`}
      subtitulo={guia.referencia}
      rodape={
        <RodapeDaLeitura
          atual={atual}
          aoConfirmar={() => {
            setLeitura({ guiaId: guia.id, marcado: true, confirmada: true });
          }}
        />
      }
    >
      <GuiaAberto
        guia={guia}
        marcado={atual?.marcado === true}
        aoAlternar={() => {
          setLeitura({ guiaId: guia.id, marcado: atual?.marcado !== true, confirmada: false });
        }}
      />
      {lista}
    </TelaDoCampo>
  );
}
