import type { LotacaoConsultada } from '@central/aplicacao';
import type { RecomendacaoDaLotacao } from '@central/dominio';
import { Botao } from '@central/ui';
import { useLayoutEffect, useRef } from 'react';
import { naEpoca, plural } from '../exibicao.ts';
import { estaForaDaFaixa } from '../pastosDaTabela.ts';
import { relacaoDoConjunto } from './CartaoDaRelacao.tsx';
import { palavraDaFaixa } from './SeloDaFaixa.tsx';

export type PropsDoResumoDaPublicacao = {
  readonly lotacao: LotacaoConsultada;
  readonly recomendacao: RecomendacaoDaLotacao;
  readonly versao: number;
  readonly publicando: 'sim' | 'nao';
  readonly erro: string | undefined;
  readonly aoConfirmar: () => void;
  readonly aoCancelar: () => void;
};

function Linha({ rotulo, valor }: { readonly rotulo: string; readonly valor: string }) {
  return (
    <div className="flex justify-between gap-4 border-t border-border py-2 text-sm leading-5">
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd className="text-right font-semibold text-foreground tabular-nums">{valor}</dd>
    </div>
  );
}

function relacaoDaFazenda(lotacao: LotacaoConsultada): string {
  if (!lotacao.fazenda.ok) return 'sem pasto em uso';
  const fazenda = lotacao.fazenda.valor;
  return `${relacaoDoConjunto(fazenda)} · ${palavraDaFaixa(fazenda.classificacao.faixa)}`;
}

function prenderTab(evento: KeyboardEvent, caixa: HTMLElement | null) {
  const focaveis = [...(caixa?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])];
  const primeiro = focaveis.at(0);
  const ultimo = focaveis.at(-1);
  if (primeiro === undefined || ultimo === undefined) return;
  const voltando = evento.shiftKey;
  if (voltando && document.activeElement === primeiro) {
    evento.preventDefault();
    ultimo.focus();
  } else if (!voltando && document.activeElement === ultimo) {
    evento.preventDefault();
    primeiro.focus();
  }
}

function useFocoPreso(aoCancelar: () => void) {
  const confirmar = useRef<HTMLButtonElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const fechar = useRef(aoCancelar);
  useLayoutEffect(() => {
    fechar.current = aoCancelar;
  }, [aoCancelar]);
  useLayoutEffect(() => {
    const gatilho = document.activeElement;
    confirmar.current?.focus();
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') fechar.current();
      if (evento.key === 'Tab') prenderTab(evento, caixa.current);
    };
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      if (gatilho instanceof HTMLElement) gatilho.focus();
    };
  }, []);
  return { confirmar, caixa };
}

export function ResumoDaPublicacao(props: PropsDoResumoDaPublicacao) {
  const { lotacao, recomendacao, versao } = props;
  const { confirmar, caixa } = useFocoPreso(props.aoCancelar);
  const foraDaFaixa = lotacao.pastos.filter(estaForaDaFaixa).length;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-veu p-4">
      <div
        ref={caixa}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-da-publicacao"
        aria-describedby="impacto-da-publicacao"
        className="flex w-full max-w-[560px] flex-col bg-card shadow-sobreposta"
      >
        <div className="flex flex-col gap-3 px-6 pt-6 pb-4">
          <h2 id="titulo-da-publicacao" className="font-display text-titulo-2 font-semibold text-foreground">
            {`Publicar a lotação v${String(versao)}?`}
          </h2>
          <p id="impacto-da-publicacao" className="text-sm leading-5 text-foreground">
            {`A v${String(versao)} vale a partir de hoje, no dia da fazenda, e fica só leitura. Mudanças depois viram um novo rascunho.`}
          </p>
          <dl className="flex flex-col">
            <Linha rotulo={`Carga ÷ suporte ${naEpoca(lotacao.referencia.epoca)}`} valor={relacaoDaFazenda(lotacao)} />
            <Linha rotulo="Pastos fora da faixa" valor={plural(foraDaFaixa, 'pasto', 'pastos')} />
            <Linha
              rotulo="Recomendações por pasto"
              valor={plural(recomendacao.porPasto.length, 'recomendação', 'recomendações')}
            />
          </dl>
          <p className="border-l-3 border-border pl-3 text-[13px] leading-[18px] text-foreground">
            {recomendacao.geral}
          </p>
          {props.erro === undefined ? null : (
            <p role="alert" className="text-sm leading-5 font-semibold text-destructive">
              {props.erro}
            </p>
          )}
        </div>
        <div className="flex justify-end gap-3 bg-secondary px-6 py-4">
          <Botao variante="secundario" onClick={props.aoCancelar} disabled={props.publicando === 'sim'}>
            Cancelar
          </Botao>
          <Botao
            ref={confirmar}
            variante="primario"
            carregando={props.publicando === 'sim'}
            textoCarregando="Publicando…"
            onClick={props.aoConfirmar}
          >
            {`Publicar v${String(versao)}`}
          </Botao>
        </div>
      </div>
    </div>
  );
}
