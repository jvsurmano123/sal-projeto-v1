import { Botao } from '@central/ui';
import { CircleX } from 'lucide-react';
import { Entrada } from '../../comum';
import { errosDaSecao, perguntaComErro } from '../dados/conferenciaDoRoteiro.ts';
import { nomeDaPergunta, nomeDaSecao, type Passo } from '../dados/ordemDoRoteiro.ts';
import { descricaoDaResposta, type PerguntaEmEdicao, type SecaoEmEdicao } from '../dados/roteiroEmEdicao.ts';
import { AlcaDeArrastar, alvoDoArrasto, type Arrasto } from './AlcaDeArrastar.tsx';
import { BotoesDeOrdem } from './BotoesDeOrdem.tsx';
import type { ModoDoPadrao } from './CorpoDoPadrao.tsx';

export type AcoesDaLista = {
  readonly modo: ModoDoPadrao;
  readonly escolhida: string;
  readonly mudadas: ReadonlySet<string>;
  readonly arrasto: Arrasto;
  readonly podeMover: (id: string, passo: Passo) => boolean;
  readonly aoMover: (id: string, passo: Passo) => void;
  readonly aoEscolher: (id: string) => void;
  readonly aoCriarPergunta: (secaoId: string) => void;
  readonly aoMudarTitulo: (secaoId: string, titulo: string) => void;
  readonly aoTirarSecao: (secaoId: string) => void;
};

function ResumoDaResposta({ pergunta, modo }: { readonly pergunta: PerguntaEmEdicao; readonly modo: ModoDoPadrao }) {
  return (
    <span className="flex flex-wrap items-center gap-2 text-xs font-normal text-muted-foreground">
      {descricaoDaResposta(pergunta)}
      {pergunta.marca === '' ? null : (
        <span className="rounded-[3px] bg-secondary px-2 py-0.5 font-semibold text-foreground">{pergunta.marca}</span>
      )}
      {modo === 'rascunho' && perguntaComErro(pergunta) ? (
        <span className="inline-flex items-center gap-1 font-semibold text-status-danger">
          <CircleX aria-hidden="true" className="size-4" />
          Falta corrigir
        </span>
      ) : null}
    </span>
  );
}

function LinhaDaPergunta({ pergunta, acoes }: { readonly pergunta: PerguntaEmEdicao; readonly acoes: AcoesDaLista }) {
  const { id } = pergunta;
  const emRascunho = acoes.modo === 'rascunho';
  const mudada = emRascunho && acoes.mudadas.has(id);
  return (
    <li
      {...(emRascunho ? alvoDoArrasto(id, acoes.arrasto) : {})}
      className={`flex items-center border-t border-border ${mudada ? 'bg-status-warning-soft' : ''}`}
    >
      {emRascunho ? <AlcaDeArrastar id={id} arrasto={acoes.arrasto} /> : null}
      <button
        type="button"
        aria-current={id === acoes.escolhida ? 'true' : undefined}
        onClick={() => {
          acoes.aoEscolher(id);
        }}
        className="flex min-h-11 min-w-0 grow flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-3 text-left text-sm hover:bg-secondary aria-[current=true]:font-semibold"
      >
        <span className="min-w-0 break-words">
          {mudada ? '• ' : ''}
          {nomeDaPergunta(pergunta)}
        </span>
        <ResumoDaResposta pergunta={pergunta} modo={acoes.modo} />
      </button>
      {emRascunho ? (
        <BotoesDeOrdem id={id} nome={nomeDaPergunta(pergunta)} podeMover={acoes.podeMover} aoMover={acoes.aoMover} />
      ) : null}
    </li>
  );
}

function CabecalhoEmEdicao({ secao, acoes }: { readonly secao: SecaoEmEdicao; readonly acoes: AcoesDaLista }) {
  const nome = nomeDaSecao(secao);
  return (
    <div
      {...alvoDoArrasto(secao.id, acoes.arrasto)}
      role="group"
      aria-label={`Seção: ${nome}`}
      className="flex flex-wrap items-end gap-2 bg-secondary px-3 py-3"
    >
      <AlcaDeArrastar id={secao.id} arrasto={acoes.arrasto} />
      <div className="min-w-0 grow basis-52">
        <Entrada
          rotulo="Nome da seção"
          valor={secao.titulo}
          erro={errosDaSecao(secao).titulo}
          data-secao={secao.id}
          aoMudar={(titulo) => {
            acoes.aoMudarTitulo(secao.id, titulo);
          }}
        />
      </div>
      <BotoesDeOrdem id={secao.id} nome={nome} podeMover={acoes.podeMover} aoMover={acoes.aoMover} />
      <Botao
        variante="secundario"
        className="h-11"
        aria-label={`Tirar do roteiro: ${nome}`}
        onClick={() => {
          acoes.aoTirarSecao(secao.id);
        }}
      >
        Tirar do roteiro
      </Botao>
    </div>
  );
}

export function SecaoDoEditor({ secao, acoes }: { readonly secao: SecaoEmEdicao; readonly acoes: AcoesDaLista }) {
  const emRascunho = acoes.modo === 'rascunho';
  const semPergunta = emRascunho ? errosDaSecao(secao).perguntas : undefined;
  const total = secao.perguntas.length;
  return (
    <li className="border-b border-border last:border-b-0">
      {emRascunho ? (
        <CabecalhoEmEdicao secao={secao} acoes={acoes} />
      ) : (
        <p className="flex items-center justify-between gap-2 bg-secondary px-3 py-3 text-sm font-semibold">
          {nomeDaSecao(secao)}
          <span className="text-xs font-normal text-muted-foreground">
            {total === 1 ? '1 pergunta' : `${String(total)} perguntas`}
          </span>
        </p>
      )}
      <ul aria-label={`Perguntas de ${nomeDaSecao(secao)}`}>
        {secao.perguntas.map((pergunta) => (
          <LinhaDaPergunta key={pergunta.id} pergunta={pergunta} acoes={acoes} />
        ))}
      </ul>
      {emRascunho ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-border p-3">
          <Botao
            variante="secundario"
            className="h-11"
            aria-label={`Nova pergunta em ${nomeDaSecao(secao)}`}
            onClick={() => {
              acoes.aoCriarPergunta(secao.id);
            }}
          >
            Nova pergunta
          </Botao>
          {semPergunta === undefined ? null : (
            <p role="alert" className="text-rotulo text-destructive">
              {semPergunta}
            </p>
          )}
        </div>
      ) : null}
    </li>
  );
}
