import { caminhoDeTelaValido } from '@central/dominio';
import { Botao } from '@central/ui';
import { X } from 'lucide-react';
import { useState } from 'react';
import { Entrada } from '../../comum';

const ROTULO = 'Telas onde aparece no “?”';

function erroDaTela(tela: string, telas: ReadonlyArray<string>): string | undefined {
  if (!caminhoDeTelaValido(tela)) return 'O caminho começa com “/” e não tem espaço. Ex.: /fazenda/:fazendaId/ajuda';
  return telas.includes(tela) ? 'Esta tela já está na lista.' : undefined;
}

function ListaDeTelas(props: {
  readonly telas: ReadonlyArray<string>;
  readonly aoRemover: (tela: string) => void;
}) {
  if (props.telas.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma tela: o POP não aparece no “?”.</p>;
  }
  return (
    <ul aria-label={ROTULO} className="flex flex-wrap gap-2">
      {props.telas.map((tela) => (
        <li key={tela}>
          <button
            type="button"
            aria-label={`Remover a tela ${tela}`}
            onClick={() => {
              props.aoRemover(tela);
            }}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-[3px] bg-foreground px-2.5 font-mono text-[13px] font-medium break-all text-background"
          >
            {tela}
            <X aria-hidden="true" className="size-3.5 shrink-0" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function TelasDoPop(props: {
  readonly telas: ReadonlyArray<string>;
  readonly aoMudar: (telas: ReadonlyArray<string>) => void;
}) {
  const [nova, setNova] = useState('');
  const [erro, setErro] = useState<string | undefined>(undefined);
  const adicionar = () => {
    const tela = nova.trim();
    const motivo = erroDaTela(tela, props.telas);
    setErro(motivo);
    if (motivo !== undefined) return;
    props.aoMudar([...props.telas, tela]);
    setNova('');
  };
  return (
    <div className="flex flex-col gap-2">
      <span className="text-rotulo font-medium">{ROTULO}</span>
      <ListaDeTelas
        telas={props.telas}
        aoRemover={(tela) => {
          props.aoMudar(props.telas.filter((outra) => outra !== tela));
        }}
      />
      <Entrada
        rotulo="Caminho da tela"
        placeholder="/fazenda/:fazendaId/ajuda"
        valor={nova}
        erro={erro}
        aoMudar={(valor) => {
          setNova(valor);
          setErro(undefined);
        }}
      />
      <div>
        <Botao variante="secundario" onClick={adicionar}>
          Adicionar tela
        </Botao>
      </div>
    </div>
  );
}
