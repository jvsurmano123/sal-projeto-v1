import type { DadosDoHistoricoDeDistribuicoesDaTelaDeRotina } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Seletor } from '../../cliente/index.ts';
import { filtrarPorRetiro, TODOS_OS_RETIROS } from './filtroDeRetiro.ts';
import { ResumoDasDistribuicoes } from './ResumoDasDistribuicoes.tsx';
import { TabelaDeDistribuicoes } from './TabelaDeDistribuicoes.tsx';

function BarraDeSelecao(props: {
  readonly quantidade: number;
  readonly totalNoFiltro: number;
  readonly aoSelecionarTudo: () => void;
  readonly aoExcluir: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-secondary px-3 py-2 text-sm leading-5">
      <span className="font-semibold text-foreground">
        {props.quantidade} {props.quantidade === 1 ? 'selecionado' : 'selecionados'}
      </span>
      <Botao variante="texto" onClick={props.aoSelecionarTudo}>
        {`Selecionar tudo no filtro (${props.totalNoFiltro.toLocaleString('pt-BR')})`}
      </Botao>
      <span className="grow" />
      <Botao variante="texto" className="font-semibold text-destructive" onClick={props.aoExcluir}>
        Excluir lançamentos
      </Botao>
      <span className="text-[13px] text-muted-foreground">só o administrador pode excluir</span>
    </div>
  );
}

export function CorpoDoHistorico(props: {
  readonly conteudo: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina;
  readonly retiro: string;
  readonly aoMudarRetiro: (retiro: string) => void;
  readonly aoExcluir: () => void;
}) {
  const { conteudo, retiro } = props;
  const [selecionados, setSelecionados] = useState<ReadonlySet<string>>(new Set());
  const visiveis = filtrarPorRetiro(conteudo.lancamentos, retiro);
  const total = retiro === TODOS_OS_RETIROS ? conteudo.lancamentosNoFiltro : visiveis.length;
  const alternar = (id: string) => {
    const proximo = new Set(selecionados);
    if (!proximo.delete(id)) proximo.add(id);
    setSelecionados(proximo);
  };
  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <Seletor
          rotulo="Período"
          valor={conteudo.periodo}
          aoMudar={() => undefined}
          opcoes={[{ valor: conteudo.periodo, rotulo: conteudo.periodo }]}
        />
        <Seletor
          rotulo="Retiro"
          valor={retiro}
          aoMudar={props.aoMudarRetiro}
          opcoes={[
            { valor: TODOS_OS_RETIROS, rotulo: 'Todos os retiros' },
            ...conteudo.retiros.map((nome) => ({ valor: nome, rotulo: nome })),
          ]}
        />
        <p className="pb-2.5 text-[13px] leading-[18px] text-muted-foreground">
          Exportação usa o período e o retiro escolhidos aqui
        </p>
      </div>
      <ResumoDasDistribuicoes conteudo={conteudo} />
      {selecionados.size === 0 ? null : (
        <BarraDeSelecao
          quantidade={selecionados.size}
          totalNoFiltro={total}
          aoSelecionarTudo={() => {
            setSelecionados(new Set(visiveis.map((item) => item.id)));
          }}
          aoExcluir={() => {
            props.aoExcluir();
            setSelecionados(new Set());
          }}
        />
      )}
      <TabelaDeDistribuicoes lancamentos={visiveis} selecionados={selecionados} aoAlternar={alternar} />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        {`${total.toLocaleString('pt-BR')} lançamentos no filtro · mostrando ${String(visiveis.length)}`}
      </p>
    </>
  );
}
