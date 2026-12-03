import { Botao } from '@central/ui';
import type { Dispatch, SetStateAction } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Escolha, Vazio } from '../../comum';
import type { DistribuicaoLancada } from '../tipos.ts';
import { AcoesDasDistribuicoes } from './AcoesDasDistribuicoes.tsx';
import { TabelaDeDistribuicoes } from './TabelaDeDistribuicoes.tsx';

export function AvisoDePastosSemDistribuicao({ pastos }: { readonly pastos: ReadonlyArray<string> }) {
  return (
    <p className="flex items-center gap-2 border-l-3 border-status-warning bg-status-warning-soft p-3 text-sm">
      <TriangleAlert aria-hidden="true" className="size-4" />
      {pastos.length} pastos sem distribuição: {pastos.join(', ')}
    </p>
  );
}

export function BarraDeSelecao(props: {
  readonly quantidade: number;
  readonly podeExcluir: 'sim' | 'nao';
  readonly aoLimpar: () => void;
  readonly aoExcluir: () => void;
}) {
  if (props.podeExcluir === 'nao' || props.quantidade === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 bg-foreground px-3 py-2 text-sm text-background">
      <span className="grow font-semibold">{props.quantidade} selecionados</span>
      <Botao variante="texto" onClick={props.aoLimpar}>
        Limpar
      </Botao>
      <Botao variante="perigo" onClick={props.aoExcluir}>
        Excluir selecionados
      </Botao>
    </div>
  );
}

export function BarraDeFiltros(props: {
  readonly periodo: string;
  readonly retiro: string;
  readonly retiros: ReadonlyArray<string>;
  readonly registros: number;
  readonly aoMudarRetiro: (retiro: string) => void;
  readonly aoAtualizar: () => void;
  readonly aoExportar: (saida: string) => void;
}) {
  const opcoes = [
    { valor: 'todos', rotulo: 'Todos os retiros' },
    ...props.retiros.map((nome) => ({ valor: nome, rotulo: nome })),
  ];
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <p className="text-sm">
          Período <span className="font-medium tabular-nums">{props.periodo}</span>
        </p>
        <Escolha rotulo="Retiro" valor={props.retiro} opcoes={opcoes} aoMudar={props.aoMudarRetiro} />
      </div>
      <AcoesDasDistribuicoes
        registros={props.registros}
        aoAtualizar={props.aoAtualizar}
        aoExportar={props.aoExportar}
      />
    </div>
  );
}

export function ListaDasDistribuicoes(props: {
  readonly lancamentos: ReadonlyArray<DistribuicaoLancada>;
  readonly selecionados: ReadonlyArray<string>;
  readonly podeExcluir: 'sim' | 'nao';
  readonly aoMudarMarcados: Dispatch<SetStateAction<ReadonlyArray<string>>>;
  readonly aoExcluir: (id: string) => void;
}) {
  if (props.lancamentos.length === 0) {
    return <Vazio titulo="Nenhuma distribuição neste período">Mude o período ou o retiro.</Vazio>;
  }
  const { aoMudarMarcados, ...resto } = props;
  return (
    <TabelaDeDistribuicoes
      {...resto}
      aoMarcar={(id) => {
        aoMudarMarcados((atual) => (atual.includes(id) ? atual.filter((outro) => outro !== id) : [...atual, id]));
      }}
    />
  );
}
