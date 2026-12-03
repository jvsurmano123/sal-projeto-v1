import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, TextoLongo } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';

export const prancheta = 'T-409' as const;

const NOTAS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function EscalaDeNotas(props: { readonly nota: number | null; readonly aoEscolher: (nota: number) => void }) {
  return (
    <div role="group" aria-label="Nota de 0 a 10" className="flex flex-wrap gap-2">
      {NOTAS.map((nota) => (
        <button
          key={nota}
          type="button"
          aria-pressed={props.nota === nota}
          onClick={() => {
            props.aoEscolher(nota);
          }}
          className={`size-12 border text-base font-semibold tabular-nums ${props.nota === nota ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card hover:bg-secondary'}`}
        >
          {nota}
        </button>
      ))}
    </div>
  );
}

function CorpoDaAvaliacao() {
  const { age } = usePermissoes();
  const [nota, setNota] = useState<number | null>(null);
  const [comentario, setComentario] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  if (!age)
    return <p className="text-sm text-muted-foreground">O seu papel só lê. A avaliação é do dono e do gerente.</p>;
  return (
    <Cartao titulo="Quanto você recomendaria a Máxima a outro produtor?">
      <EscalaDeNotas nota={nota} aoEscolher={setNota} />
      <TextoLongo rotulo="Comentário (opcional)" valor={comentario} aoMudar={setComentario} />
      <p className="text-[13px] text-muted-foreground">A sua consultora não vê esta avaliação.</p>
      <AvisoDeExemplo mensagem={aviso} />
      <div className="flex flex-wrap gap-3">
        <Botao
          disabled={nota === null}
          onClick={() => {
            setAviso('A avaliação não foi enviada.');
          }}
        >
          {nota === null ? 'Escolha uma nota' : 'Enviar'}
        </Botao>
        <Botao
          variante="secundario"
          onClick={() => {
            setAviso('A pergunta foi adiada só nesta tela.');
          }}
        >
          Agora não
        </Botao>
      </div>
    </Cartao>
  );
}

export function TelaAvaliacao() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerPreferencias}
      area="Acompanhamento"
      titulo="Avaliação"
      descricao="Pergunta trimestral e nota rápida depois de visitas e entregas."
    >
      {() => <CorpoDaAvaliacao />}
    </TelaDaFazenda>
  );
}
