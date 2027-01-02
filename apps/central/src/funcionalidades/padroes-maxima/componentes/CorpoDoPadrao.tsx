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
  readonly acao: AcaoNoPadrao;
  readonly salvar: 'liberado' | 'bloqueado';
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
        <Botao
          variante="secundario"
          disabled={props.acao !== 'nenhuma' || props.salvar === 'bloqueado'}
          onClick={props.aoSalvar}
        >
          {props.acao === 'salvando' ? 'Salvando…' : 'Salvar rascunho'}
        </Botao>
      ) : (
        <Botao variante="secundario" onClick={props.aoCriar}>
          Criar rascunho v{documento.versaoPublicada + 1}
        </Botao>
      )}
    </div>
  );
}

type AcoesDoCorpo = {
  readonly acao: AcaoNoPadrao;
  readonly aoSalvar: () => void;
  readonly aoPublicar: () => void;
  readonly selo: ReactNode;
  readonly aviso: ReactNode;
};

function useAcoesDoCorpo(props: {
  readonly gravacao: GravacaoNaBarra | undefined;
  readonly aoPublicar: (() => void) | undefined;
  readonly versao: number;
}): AcoesDoCorpo {
  const exemplo = useNadaGravado();
  const { gravacao } = props;
  if (gravacao !== undefined) return { ...gravacao, selo: null, aviso: <AvisoDaGravacao aviso={gravacao.aviso} /> };
  return {
    acao: 'nenhuma',
    aoSalvar: () => {
      exemplo.registrar('Rascunho salvo');
    },
    aoPublicar:
      props.aoPublicar ??
      (() => {
        exemplo.registrar(`Publicação da v${String(props.versao)} pedida`);
      }),
    selo: <SeloDeExemplo />,
    aviso: <AvisoNadaGravado acao={exemplo.acao} />,
  };
}

function AvisoDeBloqueio(props: {
  readonly versao: number;
  readonly motivo: string;
  readonly salvar: 'liberado' | 'bloqueado';
}) {
  const publicar = `"Publicar v${String(props.versao)}"`;
  return (
    <p
      role="alert"
      className="flex items-center gap-3 border-l-3 border-status-danger bg-status-danger-soft px-4 py-3 text-sm"
    >
      <CircleX aria-hidden="true" className="size-4 shrink-0 text-status-danger" />
      <span>
        {props.salvar === 'bloqueado'
          ? `${publicar} e "Salvar rascunho" ficam desligados`
          : `${publicar} fica desligado`}{' '}
        até corrigir <strong>{props.motivo}</strong>.
      </span>
    </p>
  );
}

export function CorpoDoPadrao(props: {
  readonly codigo: string;
  readonly titulo: string;
  readonly documento: DocumentoDoPadrao;
  readonly alteracoes: number;
  readonly motivoParaNaoPublicar?: string;
  readonly motivoParaNaoSalvar?: string;
  readonly aoPublicar?: () => void;
  readonly gravacao?: GravacaoNaBarra;
  readonly children: (modo: ModoDoPadrao) => ReactNode;
}) {
  const [modo, setModo] = useState<ModoDoPadrao>(props.documento.modoInicial);
  const versao = props.documento.versaoPublicada + 1;
  const acoes = useAcoesDoCorpo({ gravacao: props.gravacao, aoPublicar: props.aoPublicar, versao });
  const motivo = props.motivoParaNaoSalvar ?? props.motivoParaNaoPublicar;
  const salvar = props.motivoParaNaoSalvar === undefined ? 'liberado' : 'bloqueado';
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <CabecalhoDaPagina sobretitulo={`Padrões Máxima › ${props.codigo}`} titulo={props.titulo} />
          {acoes.selo}
        </div>
        {modo === 'rascunho' ? (
          <Botao disabled={motivo !== undefined || acoes.acao !== 'nenhuma'} onClick={acoes.aoPublicar}>
            {acoes.acao === 'publicando' ? `Publicando v${String(versao)}…` : `Publicar v${String(versao)}`}
          </Botao>
        ) : null}
      </div>
      <BarraDoPadrao
        documento={props.documento}
        modo={modo}
        alteracoes={props.alteracoes}
        acao={acoes.acao}
        salvar={salvar}
        aoCriar={() => {
          setModo('rascunho');
        }}
        aoSalvar={acoes.aoSalvar}
      />
      {modo === 'rascunho' && motivo !== undefined ? (
        <AvisoDeBloqueio versao={versao} motivo={motivo} salvar={salvar} />
      ) : null}
      {acoes.aviso}
      {props.children(modo)}
    </>
  );
}
