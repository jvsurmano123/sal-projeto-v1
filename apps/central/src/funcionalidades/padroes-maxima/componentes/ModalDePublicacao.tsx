import { Botao } from '@central/ui';
import { Bell, Lock, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Gaveta, TextoLongo } from '../../comum';
import type { CategoriasDeExemplo } from '../tipos.ts';

function EfeitosDaPublicacao({ efeitos }: { readonly efeitos: CategoriasDeExemplo['aoPublicar'] }) {
  return (
    <ul className="flex flex-col gap-2 text-sm">
      <li className="flex gap-2">
        <RefreshCw aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-ok" />
        <span>
          Carga suporte e alertas de <strong>{efeitos.fazendasRecalculadas} fazendas</strong> são recalculados hoje.
        </span>
      </li>
      <li className="flex gap-2">
        <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-info" />
        <span>
          <strong>{efeitos.planosMantidos} planos publicados</strong> continuam na v{efeitos.versaoAnterior}. Nada muda
          neles.
        </span>
      </li>
      <li className="flex gap-2">
        <Bell aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-warning" />
        <span>
          <strong>{efeitos.consultoresAvisados} consultores</strong> recebem aviso para revisar, se quiserem.
        </span>
      </li>
    </ul>
  );
}

export function ModalDePublicacao(props: {
  readonly exemplo: CategoriasDeExemplo;
  readonly versao: number;
  readonly invalidas: ReadonlyArray<string>;
  readonly aoPublicar: (nota: string) => void;
  readonly aoFechar: () => void;
}) {
  const [nota, setNota] = useState('');
  const { aoPublicar: efeitos } = props.exemplo;
  return (
    <Gaveta
      titulo={`Categorias animais v${String(props.versao)}`}
      forma="modal"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Voltar ao rascunho
          </Botao>
          <Botao
            disabled={props.invalidas.length > 0}
            onClick={() => {
              props.aoPublicar(nota);
            }}
          >
            Publicar v{props.versao}
          </Botao>
        </>
      }
    >
      <p className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">Publicar nova versão</p>
      <h3 className="text-sm font-semibold">O que muda ao publicar</h3>
      <EfeitosDaPublicacao efeitos={efeitos} />
      <TextoLongo rotulo="Nota da versão (aparece no aviso)" valor={nota} aoMudar={setNota} />
      {props.invalidas.length === 0 ? null : (
        <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-[13px]">
          Corrija {props.invalidas.length} célula inválida ({props.invalidas.join(', ')}) antes de publicar.
        </p>
      )}
    </Gaveta>
  );
}
