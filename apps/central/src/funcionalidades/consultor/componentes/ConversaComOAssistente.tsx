import { Botao } from '@central/ui';
import { Mic } from 'lucide-react';
import { Entrada } from '../../comum';
import type { ConversaDoAssistente } from '../tipos.ts';

export type Mensagem = {
  readonly id: string;
  readonly autor: 'voce' | 'assistente';
  readonly linhas: ReadonlyArray<string>;
};

export function ListaDeMensagens({ mensagens }: { readonly mensagens: ReadonlyArray<Mensagem> }) {
  return (
    <ol aria-label="Conversa" className="flex flex-col gap-3">
      {mensagens.map((mensagem) => (
        <li
          key={mensagem.id}
          className={`flex flex-col gap-1 text-sm leading-5 ${mensagem.autor === 'voce' ? 'self-end bg-secondary p-3' : ''}`}
        >
          {mensagem.linhas.map((linha) => (
            <p key={linha}>{linha}</p>
          ))}
        </li>
      ))}
    </ol>
  );
}

export function CampoDePergunta(props: {
  readonly texto: string;
  readonly aoMudar: (texto: string) => void;
  readonly aoEnviar: () => void;
  readonly aoFalar: () => void;
}) {
  return (
    <form
      className="flex items-end gap-2 border-t border-border bg-secondary p-3"
      onSubmit={(evento) => {
        evento.preventDefault();
        props.aoEnviar();
      }}
    >
      <div className="grow">
        <Entrada rotulo="Pergunte sobre os dados da carteira" valor={props.texto} aoMudar={props.aoMudar} />
      </div>
      <button
        type="button"
        aria-label="Falar a pergunta"
        onClick={props.aoFalar}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        <Mic aria-hidden="true" className="size-5" />
      </button>
      <Botao type="submit">Enviar</Botao>
    </form>
  );
}

export function FontesDaResposta(props: {
  readonly conversa: ConversaDoAssistente;
  readonly aoEscolher: (pergunta: string) => void;
}) {
  const { conversa } = props;
  return (
    <aside className="flex flex-col gap-3 border border-border bg-card p-4">
      <h2 className="font-body text-titulo-3 font-semibold">Fontes da resposta</h2>
      <ul className="flex flex-col gap-2 text-sm">
        {conversa.fontes.map((fonte) => (
          <li key={fonte.id}>
            <span className="font-medium text-primary">
              [{fonte.id}] {fonte.rotulo}
            </span>
            <br />
            <span className="text-[13px] text-muted-foreground">{fonte.detalhe}</span>
          </li>
        ))}
      </ul>
      <h3 className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">Perguntas prontas</h3>
      <ul className="flex flex-col gap-1">
        {conversa.perguntasProntas.map((pergunta) => (
          <li key={pergunta}>
            <button
              type="button"
              className="min-h-11 text-left text-sm hover:underline md:min-h-8"
              onClick={() => {
                props.aoEscolher(pergunta);
              }}
            >
              {pergunta}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
