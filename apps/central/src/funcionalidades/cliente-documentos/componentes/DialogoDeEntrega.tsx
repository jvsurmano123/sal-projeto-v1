import type { RascunhoDeEntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Dialogo } from '../../cliente/index.ts';
import { SeletorDeCanais } from './SeletorDeCanais.tsx';

function oQueFalta(validade: string, canais: readonly string[]) {
  const dias = Number(validade);
  if (validade.trim() === '' || Number.isNaN(dias) || dias < 1) return 'Informe a validade do link';
  return canais.length === 0 ? 'Escolha um canal' : null;
}

export function DialogoDeEntrega(props: {
  readonly rascunho: RascunhoDeEntregaDaTelaDeDocumentos;
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  const { rascunho } = props;
  const [comentario, setComentario] = useState(rascunho.comentario);
  const [validade, setValidade] = useState(String(rascunho.validadeEmDias));
  const [canais, setCanais] = useState<readonly string[]>(rascunho.canais);
  const falta = oQueFalta(validade, canais);
  return (
    <Dialogo
      forma="modal"
      sobretitulo="T-293 · Entregar"
      titulo={`Entregar ${rascunho.titulo}`}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao disabled={falta !== null} onClick={props.aoConfirmar}>
            {falta ?? 'Entregar ao cliente'}
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-5 text-muted-foreground">
        A Entrega congela esta versão no app e em PDF ({String(rascunho.paginas)} páginas).
      </p>
      <CampoDeTexto
        rotulo="Comentário para o cliente"
        value={comentario}
        onChange={(evento) => {
          setComentario(evento.target.value);
        }}
      />
      <NumeroComUnidade
        rotulo="O link vale por"
        unidade="dias"
        inputMode="numeric"
        value={validade}
        onChange={(evento) => {
          setValidade(evento.target.value);
        }}
      />
      <SeletorDeCanais canais={canais} aoMudar={setCanais} />
    </Dialogo>
  );
}
