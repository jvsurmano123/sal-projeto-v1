import type { ItemDeRevisaoDaTelaDeRotina } from '@central/aplicacao';
import { Botao, cn } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { PainelDaComparacao } from '../componentes/PainelDaComparacao.tsx';

export const prancheta = 'T-263' as const;

function ItemDaFila(props: {
  readonly item: ItemDeRevisaoDaTelaDeRotina;
  readonly ativo: 'sim' | 'nao';
  readonly aoEscolher: () => void;
}) {
  const { item } = props;
  const conflito = item.tipo === 'conflito';
  return (
    <button
      type="button"
      aria-pressed={props.ativo === 'sim'}
      onClick={props.aoEscolher}
      className={cn(
        'flex min-h-11 w-full cursor-pointer flex-col gap-0.5 border-l-3 px-3 py-3 text-left text-sm leading-5',
        conflito ? 'border-status-conflict' : 'border-status-danger',
        props.ativo === 'sim' ? (conflito ? 'bg-status-conflict-soft' : 'bg-status-danger-soft') : 'bg-card',
      )}
    >
      <span className={cn('text-[13px] font-semibold', conflito ? 'text-status-conflict' : 'text-status-danger')}>
        {item.rotulo}
      </span>
      <span className="font-semibold text-foreground">{item.titulo}</span>
      <span className="text-[13px] text-muted-foreground">{item.apoio}</span>
    </button>
  );
}

function DetalheDoItem(props: { readonly item: ItemDeRevisaoDaTelaDeRotina; readonly aoDecidir: () => void }) {
  const { item } = props;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      {item.comparacao === null ? (
        <p className="border border-border bg-card p-4 text-sm leading-5 text-foreground">
          {item.titulo}. {item.apoio}. Compare os lançamentos no histórico de distribuições antes de decidir.
        </p>
      ) : (
        <PainelDaComparacao comparacao={item.comparacao} aoDecidir={props.aoDecidir} />
      )}
      {item.aviso === null ? null : (
        <div className="flex flex-wrap items-center justify-between gap-3 border-l-3 border-status-danger bg-status-danger-soft p-4 text-sm leading-5 text-status-danger">
          <p className="min-w-0 flex-1">{item.aviso}</p>
          <div className="flex flex-wrap gap-x-3">
            {item.acoesDoAviso.map((acao) => (
              <Botao key={acao} variante="texto" onClick={props.aoDecidir}>
                {acao}
              </Botao>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function TelaRevisoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.revisoes);
  const [escolhido, setEscolhido] = useState<string>();
  const [resolvidos, setResolvidos] = useState<readonly string[]>([]);
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-263"
      titulo="Revisões de sincronização"
      descricao="Lançamentos do campo que não entraram sozinhos. Nada se perde: o que foi digitado no aparelho fica guardado até alguém decidir."
      leitura={leitura}
    >
      {(dados) => {
        const fila = dados.itens.filter((item) => !resolvidos.includes(item.id));
        const atual = fila.find((item) => item.id === escolhido) ?? fila[0];
        return (
          <>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
              <div className="flex w-full flex-col divide-y divide-border border border-border bg-card lg:w-[360px] lg:shrink-0">
                {fila.map((item) => (
                  <ItemDaFila
                    key={item.id}
                    item={item}
                    ativo={item.id === atual?.id ? 'sim' : 'nao'}
                    aoEscolher={() => {
                      setEscolhido(item.id);
                    }}
                  />
                ))}
                <p className="px-3 py-3 text-[13px] leading-4 text-muted-foreground">
                  Resolvidas nos últimos 30 dias: {dados.resolvidasEm30Dias + resolvidos.length}
                </p>
              </div>
              {atual === undefined ? (
                <p className="text-sm leading-5 text-muted-foreground">Nenhuma revisão pendente.</p>
              ) : (
                <DetalheDoItem
                  item={atual}
                  aoDecidir={() => {
                    setResolvidos([...resolvidos, atual.id]);
                    simular();
                  }}
                />
              )}
            </div>
            {aviso}
          </>
        );
      }}
    </PaginaDaAba>
  );
}
