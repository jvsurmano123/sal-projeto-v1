import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { SobretituloDeSecao } from '../componentes/CartaoDeSecao.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';

export const prancheta = 'T-409' as const;

const NOTAS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function EscalaDeNotas(props: { readonly nota: number | null; readonly aoEscolher: (nota: number) => void }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div role="group" aria-label="Nota de 0 a 10" className="flex flex-wrap gap-1.5">
        {NOTAS.map((nota) => (
          <button
            key={nota}
            type="button"
            aria-pressed={props.nota === nota}
            onClick={() => {
              props.aoEscolher(nota);
            }}
            className={`size-12 shrink-0 text-base leading-5 tabular-nums ${props.nota === nota ? 'bg-foreground font-semibold text-background' : 'border border-input bg-card font-medium hover:bg-secondary'}`}
          >
            {nota}
          </button>
        ))}
      </div>
      <p className="flex justify-between text-xs leading-4 text-muted-foreground">
        <span>0 = nada provável</span>
        <span>10 = com certeza</span>
      </p>
    </div>
  );
}

function Comentario(props: { readonly valor: string; readonly aoMudar: (texto: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm leading-[18px] font-medium">
        Quer contar o porquê? <span className="font-normal text-muted-foreground">(opcional)</span>
      </span>
      <textarea
        value={props.valor}
        rows={2}
        placeholder="Escreva aqui…"
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className="min-h-16 w-full border border-input bg-card px-3 py-2.5 text-sm leading-[18px] placeholder:text-muted-foreground"
      />
    </label>
  );
}

function Formulario({ aoAvisar }: { readonly aoAvisar: (mensagem: string) => void }) {
  const [nota, setNota] = useState<number | null>(null);
  const [comentario, setComentario] = useState('');
  return (
    <>
      <EscalaDeNotas nota={nota} aoEscolher={setNota} />
      <Comentario valor={comentario} aoMudar={setComentario} />
      <Botao
        className="h-14 justify-center text-base"
        disabled={nota === null}
        onClick={() => {
          aoAvisar('A avaliação não foi enviada.');
        }}
      >
        {nota === null ? 'Escolha uma nota' : `Enviar nota ${String(nota)}`}
      </Botao>
      <Botao
        variante="texto"
        className="self-center"
        onClick={() => {
          aoAvisar('A pergunta foi adiada só nesta tela.');
        }}
      >
        Agora não · perguntar depois
      </Botao>
    </>
  );
}

function CorpoDaAvaliacao() {
  const { age } = usePermissoes();
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <section className="flex w-full max-w-[560px] flex-col gap-3.5 border border-border bg-card px-4 py-5">
      <SobretituloDeSecao>Pergunta do trimestre</SobretituloDeSecao>
      <h1 className="font-display text-titulo-2 font-semibold">
        De 0 a 10, quanto você recomendaria a Máxima a outro produtor?
      </h1>
      <AvisoDeExemplo mensagem={aviso} />
      {age ? (
        <Formulario aoAvisar={setAviso} />
      ) : (
        <p className="text-sm text-muted-foreground">O seu papel só lê. A avaliação é do dono e do gerente.</p>
      )}
      <p className="text-xs leading-4 text-muted-foreground">
        Uma vez por trimestre. A sua consultora não vê a nota nem o comentário: só a gestão da Máxima.
      </p>
    </section>
  );
}

export function TelaAvaliacao() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda ler={exemplos.fazenda.lerPreferencias} area="Acompanhamento" titulo="Avaliação" cabecalho="nenhum">
      {() => <CorpoDaAvaliacao />}
    </TelaDaFazenda>
  );
}
