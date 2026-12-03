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
  readonly aoCopiar: () => void;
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
      titulo={`Entregar ${rascunho.titulo}`}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoCopiar}>
            Copiar link
          </Botao>
          <Botao disabled={falta !== null} onClick={props.aoConfirmar}>
            {falta ?? 'Gerar link e compartilhar'}
          </Botao>
        </>
      }
    >
      <div className="flex gap-3">
        <div className="flex h-[156px] w-[120px] shrink-0 items-center justify-center border border-border bg-secondary text-center text-xs leading-4 text-muted-foreground">
          <span>
            Prévia do PDF
            <br />
            {`${String(rascunho.paginas)} páginas`}
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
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
        </div>
      </div>
    </Dialogo>
  );
}
