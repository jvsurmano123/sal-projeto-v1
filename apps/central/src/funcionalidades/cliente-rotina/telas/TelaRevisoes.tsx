import type { ItemDeRevisaoDaTelaDeRotina } from '@central/aplicacao';
import { cn } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DetalheDaRevisao } from '../componentes/DetalheDaRevisao.tsx';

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
      {(conteudo) => {
        const fila = conteudo.itens.filter((item) => !resolvidos.includes(item.id));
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
                  Resolvidas nos últimos 30 dias: {conteudo.resolvidasEm30Dias + resolvidos.length}
                </p>
              </div>
              {atual === undefined ? (
                <p className="text-sm leading-5 text-muted-foreground">Nenhuma revisão pendente.</p>
              ) : (
                <DetalheDaRevisao
                  key={atual.id}
                  fazendaId={leitura.fazendaId}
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
