import { Botao } from '@central/ui';
import { CircleX } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { CabecalhoDaPagina } from '../../casca';
import { SeloDeExemplo } from '../../comum';
import type { AcaoNoPadrao, AvisoDaGravacao as Aviso } from '../dados/usePadraoDocumental.ts';
import type { DocumentoDoPadrao } from '../tipos.ts';
import { AvisoDaGravacao } from './AvisoDaGravacao.tsx';
import { AvisoNadaGravado, useNadaGravado } from './AvisoNadaGravado.tsx';

export type ModoDoPadrao = 'rascunho' | 'publicado';

export type GravacaoNaBarra = {
  readonly acao: AcaoNoPadrao;
  readonly aviso: Aviso | null;
  readonly aoSalvar: () => void;
  readonly aoPublicar: () => void;
};

function textoDasAlteracoes(total: number): string {
  if (total === 0) return 'sem alterações';
  return total === 1 ? '1 alteração' : `${String(total)} alterações`;
}

function BarraDoPadrao(props: {
  readonly documento: DocumentoDoPadrao;
  readonly modo: ModoDoPadrao;
  readonly alteracoes: number;
  readonly salvando: boolean;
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
      </span>
      {documento.detalhe === '' ? null : <span className="text-muted-foreground">· {documento.detalhe}</span>}
      <span className="grow" />
      {emRascunho ? (
        <Botao variante="secundario" disabled={props.salvando} onClick={props.aoSalvar}>
          {props.salvando ? 'Salvando…' : 'Salvar rascunho'}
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
  readonly gravacao?: GravacaoNaBarra;
  readonly children: (modo: ModoDoPadrao) => ReactNode;
}) {
  const [modo, setModo] = useState<ModoDoPadrao>(props.documento.modoInicial);
  const aviso = useNadaGravado();
  const versao = props.documento.versaoPublicada + 1;
  const { gravacao } = props;
  const publicar =
    gravacao?.aoPublicar ??
    props.aoPublicar ??
    (() => {
      aviso.registrar(`Publicação da v${String(versao)} pedida`);
    });
  const ocupado = gravacao !== undefined && gravacao.acao !== 'nenhuma';
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <CabecalhoDaPagina sobretitulo={`Padrões Máxima › ${props.codigo}`} titulo={props.titulo} />
          {gravacao === undefined ? <SeloDeExemplo /> : null}
        </div>
        {modo === 'rascunho' ? (
          <Botao disabled={props.motivoParaNaoPublicar !== undefined || ocupado} onClick={publicar}>
            {gravacao?.acao === 'publicando' ? `Publicando v${String(versao)}…` : `Publicar v${String(versao)}`}
          </Botao>
        ) : null}
      </div>
      <BarraDoPadrao
        documento={props.documento}
        modo={modo}
        alteracoes={props.alteracoes}
        salvando={ocupado}
        aoCriar={() => {
          setModo('rascunho');
        }}
        aoSalvar={
          gravacao?.aoSalvar ??
          (() => {
            aviso.registrar('Rascunho salvo');
          })
        }
      />
      {modo === 'rascunho' && props.motivoParaNaoPublicar !== undefined ? (
        <p
          role="alert"
          className="flex items-center gap-3 border-l-3 border-status-danger bg-status-danger-soft px-4 py-3 text-sm"
        >
          <CircleX aria-hidden="true" className="size-4 shrink-0 text-status-danger" />
          <span>
            "Publicar v{versao}" fica desligado até corrigir <strong>{props.motivoParaNaoPublicar}</strong>.
          </span>
        </p>
      ) : null}
      {gravacao === undefined ? <AvisoNadaGravado acao={aviso.acao} /> : <AvisoDaGravacao aviso={gravacao.aviso} />}
      {props.children(modo)}
    </>
  );
}
