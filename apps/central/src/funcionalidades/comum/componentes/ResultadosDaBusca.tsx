import { Botao } from '@central/ui';
import { WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import type { BuscaNoServidor, MaisDaBusca } from '../dados/useBuscaNoServidor.ts';
import { AvisoDeFalha } from './ConteudoDaLeitura.tsx';
import { SeloDeExemplo, Vazio } from './Superficies.tsx';

function SemInternet() {
  return (
    <div role="status" className="flex max-w-[560px] gap-3 border-l-3 border-status-offline bg-status-offline-soft p-3">
      <WifiOff aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-status-offline" />
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-semibold text-foreground">Offline · a busca precisa de internet</p>
        <p className="text-[13px] leading-[18px] text-foreground">
          A busca procura no servidor. O que já está no aparelho continua funcionando; volte a buscar quando tiver
          sinal.
        </p>
      </div>
    </div>
  );
}

function Buscando() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-2">
      <span className="sr-only">Buscando…</span>
      {['h-12', 'h-12', 'h-12'].map((altura, posicao) => (
        <span
          key={`${altura}-${String(posicao)}`}
          aria-hidden="true"
          className={`${altura} animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none`}
        />
      ))}
    </div>
  );
}

function CarregarMais(props: {
  readonly mostrando: number;
  readonly total: number;
  readonly mais: MaisDaBusca;
  readonly aoCarregar: () => void;
}) {
  const faltam = props.mostrando < props.total;
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted-foreground tabular-nums">
        Mostrando {props.mostrando} de {props.total}
      </p>
      {props.mais.tipo === 'falhou' ? (
        <p role="alert" className="text-[13px] text-destructive">
          Não deu para carregar mais resultados. Tente de novo.
        </p>
      ) : null}
      {faltam ? (
        <Botao
          variante="secundario"
          carregando={props.mais.tipo === 'carregando'}
          textoCarregando="Carregando…"
          onClick={props.aoCarregar}
        >
          Carregar mais
        </Botao>
      ) : null}
    </div>
  );
}

export function ResultadosDaBusca<R>(props: {
  readonly busca: BuscaNoServidor<R>;
  readonly vazio: ReactNode;
  readonly children: (resultados: ReadonlyArray<R>) => ReactNode;
}) {
  const { situacao, carregarMais, tentarDeNovo } = props.busca;
  if (situacao.tipo === 'sem_internet') return <SemInternet />;
  if (situacao.tipo === 'curta') {
    return <p className="text-sm text-muted-foreground">Digite pelo menos 2 letras para buscar.</p>;
  }
  if (situacao.tipo === 'buscando') return <Buscando />;
  if (situacao.tipo === 'falhou') return <AvisoDeFalha erro={situacao.erro} aoTentar={tentarDeNovo} />;
  const { pagina, mais } = situacao;
  return (
    <>
      {pagina.exemplo ? <SeloDeExemplo /> : null}
      <p role="status" className="text-sm text-muted-foreground tabular-nums">
        {pagina.total} resultado(s)
      </p>
      {pagina.total === 0 ? (
        <Vazio titulo="Nada encontrado">{props.vazio}</Vazio>
      ) : (
        <>
          {props.children(pagina.resultados)}
          <CarregarMais
            mostrando={pagina.resultados.length}
            total={pagina.total}
            mais={mais}
            aoCarregar={carregarMais}
          />
        </>
      )}
    </>
  );
}
