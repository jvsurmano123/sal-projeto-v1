import { Botao } from '@central/ui';
import { useState, type ReactNode } from 'react';
import { CabecalhoDaPagina } from '../../casca';
import { SeloDeExemplo } from '../../comum';
import type { DocumentoDoPadrao } from '../tipos.ts';
import { AvisoNadaGravado, useNadaGravado } from './AvisoNadaGravado.tsx';

export type ModoDoPadrao = 'rascunho' | 'publicado';

function textoDasAlteracoes(total: number): string {
  if (total === 0) return 'sem alterações';
  return total === 1 ? '1 alteração' : `${String(total)} alterações`;
}

function BarraDoPadrao(props: {
  readonly documento: DocumentoDoPadrao;
  readonly modo: ModoDoPadrao;
  readonly alteracoes: number;
  readonly motivo: string | undefined;
  readonly aoCriar: () => void;
  readonly aoSalvar: () => void;
}) {
  const { documento, modo } = props;
  const emRascunho = modo === 'rascunho';
  const versao = documento.versaoPublicada + (emRascunho ? 1 : 0);
  return (
    <div
      role="region"
      aria-label="Documento do padrão"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border border-border bg-card px-4 py-3 text-sm"
    >
      <span
        className={`rounded-[3px] px-2 py-0.5 text-xs font-semibold ${emRascunho ? 'bg-secondary text-foreground' : 'bg-status-ok-soft text-status-ok'}`}
      >
        {emRascunho ? 'Rascunho' : 'Publicado'} v{versao}
      </span>
      <span>
        {emRascunho ? `${textoDasAlteracoes(props.alteracoes)} · ` : ''}baseado na {documento.baseadoEm}
        {documento.detalhe === '' ? '' : ` · ${documento.detalhe}`}
      </span>
      {props.motivo === undefined ? null : <span className="font-semibold text-status-danger">{props.motivo}</span>}
      <span className="grow" />
      {emRascunho ? (
        <Botao variante="secundario" onClick={props.aoSalvar}>
          Salvar rascunho
        </Botao>
      ) : (
        <Botao variante="secundario" onClick={props.aoCriar}>
          Criar rascunho v{documento.versaoPublicada + 1}
        </Botao>
      )}
    </div>
  );
}

export function CorpoDoPadrao(props: {
  readonly codigo: string;
  readonly titulo: string;
  readonly documento: DocumentoDoPadrao;
  readonly alteracoes: number;
  readonly motivoParaNaoPublicar?: string;
  readonly aoPublicar?: () => void;
  readonly children: (modo: ModoDoPadrao) => ReactNode;
}) {
  const [modo, setModo] = useState<ModoDoPadrao>(props.documento.modoInicial);
  const aviso = useNadaGravado();
  const versao = props.documento.versaoPublicada + 1;
  const publicar =
    props.aoPublicar ??
    (() => {
      aviso.registrar(`Publicação da v${String(versao)} pedida`);
    });
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <CabecalhoDaPagina sobretitulo={`Padrões Máxima › ${props.codigo}`} titulo={props.titulo} />
          <SeloDeExemplo />
        </div>
        {modo === 'rascunho' ? (
          <Botao disabled={props.motivoParaNaoPublicar !== undefined} onClick={publicar}>
            Publicar v{versao}
          </Botao>
        ) : null}
      </div>
      <BarraDoPadrao
        documento={props.documento}
        modo={modo}
        alteracoes={props.alteracoes}
        motivo={props.motivoParaNaoPublicar}
        aoCriar={() => {
          setModo('rascunho');
        }}
        aoSalvar={() => {
          aviso.registrar('Rascunho salvo');
        }}
      />
      <AvisoNadaGravado acao={aviso.acao} />
      {props.children(modo)}
    </>
  );
}
