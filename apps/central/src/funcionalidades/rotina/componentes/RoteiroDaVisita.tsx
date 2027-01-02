import { RESPOSTAS_DO_ROTEIRO, roteiroAMostrar, type ItemDoRoteiro } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { TextoLongo } from '../../comum';
import { ROTEIRO_EM_BRANCO } from '../textos.ts';
import type { PropsDaVisita } from './PassosDaVisita.tsx';

type Resposta = (typeof RESPOSTAS_DO_ROTEIRO)[number];

const ROTULO: Readonly<Record<Resposta, string>> = { ok: '✓ Ok', atencao: '! Atenção', problema: '✕ Problema' };

const SELO: Readonly<Record<Resposta, string>> = {
  ok: 'bg-status-ok-soft text-status-ok',
  atencao: 'bg-status-warning-soft text-status-warning',
  problema: 'bg-status-danger-soft text-status-danger',
};

const MARCADA: Readonly<Record<Resposta, string>> = {
  ok: 'bg-success text-primary-foreground',
  atencao: 'bg-status-warning text-primary-foreground',
  problema: 'bg-destructive text-destructive-foreground',
};

type ItemProps = {
  readonly item: ItemDoRoteiro;
  readonly aberto: boolean;
  readonly aoAbrir: () => void;
  readonly aoMudar: (item: ItemDoRoteiro) => void;
  readonly aoGerarAcao: (titulo: string) => void;
};

function ItemFechado({ item, aoAbrir }: Pick<ItemProps, 'item' | 'aoAbrir'>) {
  const estilo = item.resposta === null ? 'border-dashed border-input' : 'border-border bg-card';
  return (
    <button
      type="button"
      aria-expanded={false}
      onClick={aoAbrir}
      className={`flex min-h-12 w-full items-center justify-between gap-3 border px-3 text-left text-base ${estilo}`}
    >
      <span>{item.item}</span>
      {item.resposta === null ? (
        <span className="text-rotulo text-muted-foreground">a fazer</span>
      ) : (
        <span className={`rounded-[3px] px-2 py-0.5 text-rotulo font-semibold ${SELO[item.resposta]}`}>
          {ROTULO[item.resposta]}
        </span>
      )}
    </button>
  );
}

function RespostasDoItem({ item, aoMudar }: Pick<ItemProps, 'item' | 'aoMudar'>) {
  return (
    <div
      role="group"
      aria-label={`Resposta de ${item.item}`}
      className="grid grid-cols-3 divide-x-2 divide-foreground border-2 border-foreground"
    >
      {RESPOSTAS_DO_ROTEIRO.map((resposta) => (
        <button
          key={resposta}
          type="button"
          aria-pressed={item.resposta === resposta}
          onClick={() => {
            aoMudar({ ...item, resposta });
          }}
          className={`min-h-12 px-1 text-base font-semibold whitespace-nowrap ${item.resposta === resposta ? MARCADA[resposta] : 'bg-card text-foreground'}`}
        >
          {ROTULO[resposta]}
        </button>
      ))}
    </div>
  );
}

function ItemAberto({ item, aoMudar, aoGerarAcao }: Omit<ItemProps, 'aberto' | 'aoAbrir'>) {
  return (
    <div className="flex flex-col gap-3 border-2 border-foreground bg-card p-3">
      <p className="text-base leading-5 font-semibold">{item.item}</p>
      <RespostasDoItem item={item} aoMudar={aoMudar} />
      <TextoLongo
        rotulo="Observação"
        valor={item.observacao}
        linhas={2}
        aoMudar={(observacao) => {
          aoMudar({ ...item, observacao });
        }}
      />
      {item.resposta === 'problema' || item.resposta === 'atencao' ? (
        <Botao
          className="h-12 w-full justify-center text-base"
          onClick={() => {
            aoGerarAcao(item.item);
          }}
        >
          Gerar ação
        </Botao>
      ) : null}
    </div>
  );
}

function ItemDaVisita(props: ItemProps) {
  return <li>{props.aberto ? <ItemAberto {...props} /> : <ItemFechado {...props} />}</li>;
}

function BarraDoRoteiro({ feitos, total }: { readonly feitos: number; readonly total: number }) {
  return (
    <div className="h-2 bg-secondary" aria-hidden>
      <div className="h-2 bg-primary" style={{ width: `${String(total === 0 ? 0 : (feitos / total) * 100)}%` }} />
    </div>
  );
}

function useRoteiroEditado(lido: ReadonlyArray<ItemDoRoteiro>) {
  const [roteiro, setRoteiro] = useState(lido);
  const [posicoes] = useState(() => {
    const mostrados = new Set(roteiroAMostrar(lido));
    return new Set(lido.flatMap((item, posicao) => (mostrados.has(item) ? [posicao] : [])));
  });
  return {
    roteiro,
    itens: roteiro.flatMap((item, posicao) => (posicoes.has(posicao) ? [{ item, posicao }] : [])),
    mudarItem: (posicao: number, novo: ItemDoRoteiro) => {
      setRoteiro(roteiro.map((atual, indice) => (indice === posicao ? novo : atual)));
    },
  };
}

export function RoteiroDaVisita(props: PropsDaVisita & { readonly aoGerarAcao: (titulo: string) => void }) {
  const lido = props.visita.roteiro.length === 0 ? ROTEIRO_EM_BRANCO : props.visita.roteiro;
  const { roteiro, itens, mudarItem } = useRoteiroEditado(lido);
  const [aberto, setAberto] = useState(() => itens.find(({ item }) => item.resposta === null)?.posicao);
  const feitos = itens.filter(({ item }) => item.resposta !== null).length;
  const mudado = JSON.stringify(roteiro) !== JSON.stringify(lido);
  return (
    <section className="flex max-w-[560px] flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-titulo-2 font-semibold">Roteiro</h2>
        <p className="text-base font-semibold tabular-nums">
          {feitos} de {itens.length}
        </p>
      </div>
      <BarraDoRoteiro feitos={feitos} total={itens.length} />
      <ul className="flex flex-col gap-3">
        {itens.map(({ item, posicao }) => (
          <ItemDaVisita
            key={item.doCelular === undefined ? item.item : `celular:${item.doCelular.itemId}`}
            item={item}
            aberto={aberto === posicao}
            aoAbrir={() => {
              setAberto(posicao);
            }}
            aoGerarAcao={props.aoGerarAcao}
            aoMudar={(novo) => {
              mudarItem(posicao, novo);
            }}
          />
        ))}
      </ul>
      <Botao
        className="h-12 w-full justify-center text-base"
        disabled={!mudado}
        onClick={() => {
          props.aoEnviar({ tipo: 'salvar_roteiro', roteiro });
        }}
      >
        Salvar roteiro
      </Botao>
      {mudado ? <p className="text-sm">Há respostas que ainda não foram salvas.</p> : null}
    </section>
  );
}
