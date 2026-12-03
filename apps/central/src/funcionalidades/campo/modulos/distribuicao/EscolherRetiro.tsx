import { rotaDoCampo } from '@central/dominio';
import { BotaoDeCampo, cn } from '@central/ui';
import { CircleCheck, Play } from 'lucide-react';
import { useState } from 'react';
import { numero } from '../../componentes/formatos.ts';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';

export const prancheta = 'T-510' as const;

type OpcaoDeRetiro = {
  readonly retiroId: string;
  readonly nome: string;
  readonly cochos: number;
  readonly sacos: number;
};

type PropsDaOpcao = { readonly opcao: OpcaoDeRetiro; readonly atual: boolean; readonly aoEscolher: () => void };

function BotaoDoRetiro({ opcao, atual, aoEscolher }: PropsDaOpcao) {
  return (
    <button
      type="button"
      onClick={aoEscolher}
      className={cn(
        'flex min-h-16 w-full items-center justify-between gap-2 border-2 border-foreground bg-card p-4 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
        atual && 'border-primary',
      )}
    >
      <span className="flex flex-col">
        <span className="text-lg leading-6 font-semibold">{opcao.nome}</span>
        <span className="text-base leading-5">
          {opcao.cochos === 0 ? 'Nada para hoje' : `${numero(opcao.cochos)} cochos para hoje`}
        </span>
      </span>
      {atual ? <CircleCheck aria-label="Retiro atual" size={24} className="shrink-0 text-primary" /> : null}
    </button>
  );
}

type PropsDaConfirmacao = {
  readonly opcao: OpcaoDeRetiro;
  readonly aoComecar: () => void;
  readonly aoVoltar: () => void;
};

function ConfirmarRetiro({ opcao, aoComecar, aoVoltar }: PropsDaConfirmacao) {
  return (
    <section
      aria-label="Confirmar retiro"
      className="fixed inset-x-0 bottom-0 z-10 flex flex-col gap-3 border-t-2 border-foreground bg-card p-4"
    >
      <h2 className="font-display text-titulo-2 font-semibold">{`Começar no ${opcao.nome}?`}</h2>
      <p className="text-base leading-6">
        {`Os lançamentos de hoje vão para o ${opcao.nome}: ${numero(opcao.cochos)} cochos, ${numero(opcao.sacos)} sacos no total.`}
      </p>
      <BotaoDeCampo onClick={aoComecar}>
        <Play aria-hidden="true" size={22} />
        Começar
      </BotaoDeCampo>
      <button
        type="button"
        onClick={aoVoltar}
        className="h-14 border-2 border-input bg-card text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        Escolher outro retiro
      </button>
    </section>
  );
}

function useOpcoesDeRetiro(): ReadonlyArray<OpcaoDeRetiro> {
  const { retiros, campo, diaDoLancamento } = useFazendaNoCampo();
  return retiros.map((retiroId) => {
    const paradas = rotaDoCampo(campo.foto, retiroId, diaDoLancamento);
    return {
      retiroId,
      nome: campo.foto.retiros.find(({ id }) => id === retiroId)?.nome ?? 'Retiro',
      cochos: paradas.length,
      sacos: paradas.reduce((soma, { instrucao }) => soma + (instrucao.tipo === 'sacos' ? instrucao.sacos : 0), 0),
    };
  });
}

export function EscolherRetiro({ aoEscolher }: { readonly aoEscolher: () => void }) {
  const { retiroId, escolherRetiro, campo } = useFazendaNoCampo();
  const [pendente, setPendente] = useState<string | null>(null);
  const opcoes = useOpcoesDeRetiro();
  const escolhida = opcoes.find((opcao) => opcao.retiroId === pendente);
  return (
    <TelaDoCampo titulo="Distribuição" subtitulo={campo.foto.nome}>
      <h2 className="text-lg leading-6 font-semibold">Em qual retiro vai trabalhar hoje?</h2>
      <ul className="flex flex-col gap-3">
        {opcoes.map((opcao) => (
          <li key={opcao.retiroId}>
            <BotaoDoRetiro
              opcao={opcao}
              atual={opcao.retiroId === retiroId}
              aoEscolher={() => {
                setPendente(opcao.retiroId);
              }}
            />
          </li>
        ))}
      </ul>
      {escolhida === undefined ? null : (
        <ConfirmarRetiro
          opcao={escolhida}
          aoComecar={() => {
            escolherRetiro(escolhida.retiroId);
            setPendente(null);
            aoEscolher();
          }}
          aoVoltar={() => {
            setPendente(null);
          }}
        />
      )}
    </TelaDoCampo>
  );
}
