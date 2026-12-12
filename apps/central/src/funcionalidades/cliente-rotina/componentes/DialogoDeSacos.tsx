import { Botao, CampoDeTexto } from '@central/ui';
import { useState, type ReactNode } from 'react';
import { Dialogo } from '../../cliente/index.ts';

export function sacosInformados(texto: string): number | null {
  const limpo = texto.trim();
  if (!/^\d+$/.test(limpo)) return null;
  const sacos = Number(limpo);
  return sacos > 0 ? sacos : null;
}

type Falta = 'sacos' | 'motivo' | 'nada';

function textoDoBotao(falta: Falta, botao: string) {
  if (falta === 'sacos') return 'Informe os sacos';
  if (falta === 'motivo') return 'Escreva o motivo';
  return botao;
}

export function DialogoDeSacos(props: {
  readonly titulo: string;
  readonly rotuloDosSacos: string;
  readonly rotuloDoMotivo: string | null;
  readonly textoDoBotao: string;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (sacos: number, motivo: string) => void;
  readonly children?: ReactNode;
}) {
  const [texto, setTexto] = useState('');
  const [motivo, setMotivo] = useState('');
  const sacos = sacosInformados(texto);
  const semMotivo = props.rotuloDoMotivo !== null && motivo.trim() === '';
  const falta: Falta = sacos === null ? 'sacos' : semMotivo ? 'motivo' : 'nada';
  return (
    <Dialogo
      forma="modal"
      titulo={props.titulo}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            disabled={falta !== 'nada'}
            onClick={() => {
              if (sacos !== null) props.aoConfirmar(sacos, motivo.trim());
            }}
          >
            {textoDoBotao(falta, props.textoDoBotao)}
          </Botao>
        </>
      }
    >
      {props.children}
      <CampoDeTexto
        rotulo={props.rotuloDosSacos}
        inputMode="numeric"
        value={texto}
        onChange={(evento) => {
          setTexto(evento.target.value);
        }}
      />
      {props.rotuloDoMotivo === null ? null : (
        <CampoDeTexto
          rotulo={props.rotuloDoMotivo}
          value={motivo}
          onChange={(evento) => {
            setMotivo(evento.target.value);
          }}
        />
      )}
    </Dialogo>
  );
}
