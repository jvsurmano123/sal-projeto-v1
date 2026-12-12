import type { DadosDasRevisoesDaTelaDeRotina, ItemDeRevisaoDaTelaDeRotina } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoDoEnvio, useEnvio } from '../../comum';
import { DetalheDaRevisao, type AoDecidirARevisao } from '../componentes/DetalheDaRevisao.tsx';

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
      className={`flex min-h-11 w-full cursor-pointer flex-col gap-0.5 border-l-3 px-3 py-3 text-left text-sm leading-5 ${
        conflito ? 'border-status-conflict' : 'border-status-danger'
      } ${props.ativo === 'sim' ? (conflito ? 'bg-status-conflict-soft' : 'bg-status-danger-soft') : 'bg-card'}`}
    >
      <span className={`text-[13px] font-semibold ${conflito ? 'text-status-conflict' : 'text-status-danger'}`}>
        {item.rotulo}
      </span>
      <span className="font-semibold text-foreground">{item.titulo}</span>
      <span className="text-[13px] text-muted-foreground">{item.apoio}</span>
    </button>
  );
}

function ConteudoDaFila(props: {
  readonly conteudo: DadosDasRevisoesDaTelaDeRotina;
  readonly fazendaId: string;
  readonly escolhido: string | undefined;
  readonly situacao: ReturnType<typeof useEnvio>['situacao'];
  readonly aoEscolher: (id: string) => void;
  readonly aoDecidir: (item: ItemDeRevisaoDaTelaDeRotina, ...decisao: Parameters<AoDecidirARevisao>) => void;
}) {
  const atual = props.conteudo.itens.find((item) => item.id === props.escolhido) ?? props.conteudo.itens[0];
  return (
    <>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex w-full flex-col divide-y divide-border border border-border bg-card lg:w-[360px] lg:shrink-0">
          {props.conteudo.itens.map((item) => (
            <ItemDaFila
              key={item.id}
              item={item}
              ativo={item.id === atual?.id ? 'sim' : 'nao'}
              aoEscolher={() => {
                props.aoEscolher(item.id);
              }}
            />
          ))}
          <p className="px-3 py-3 text-[13px] leading-4 text-muted-foreground">
            Resolvidas nos últimos 30 dias: {props.conteudo.resolvidasEm30Dias}
          </p>
        </div>
        {atual === undefined ? (
          <p className="text-sm leading-5 text-muted-foreground">Nenhuma revisão pendente.</p>
        ) : (
          <DetalheDaRevisao
            key={atual.id}
            fazendaId={props.fazendaId}
            item={atual}
            aoDecidir={(resultado, motivo, payloadAjustado) => {
              props.aoDecidir(atual, resultado, motivo, payloadAjustado);
            }}
          />
        )}
      </div>
      <AvisoDoEnvio situacao={props.situacao} />
    </>
  );
}

export function TelaRevisoes() {
  const { paginaDoCliente, gestao } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.revisoes);
  const [escolhido, setEscolhido] = useState<string>();
  const { situacao, enviar } = useEnvio(() => {
    setEscolhido(undefined);
    leitura.tentarDeNovo();
  });
  const decidir = (
    item: ItemDeRevisaoDaTelaDeRotina,
    ...[resultado, motivo, payloadAjustado]: Parameters<AoDecidirARevisao>
  ) => {
    if (gestao.decidirLancamento === undefined) return;
    enviar(gestao.decidirLancamento, {
      id: item.id,
      comando: {
        fazendaId: leitura.fazendaId,
        decisao: resultado,
        motivo: motivo.trim() === '' ? null : motivo,
        payloadAjustado,
      },
    });
  };
  return (
    <PaginaDaAba
      titulo="Revisões de sincronização"
      descricao="Lançamentos do campo que não entraram sozinhos. Nada se perde: o que foi digitado no aparelho fica guardado até alguém decidir."
      leitura={leitura}
    >
      {(conteudo) => (
        <ConteudoDaFila
          conteudo={conteudo}
          fazendaId={leitura.fazendaId}
          escolhido={escolhido}
          situacao={situacao}
          aoEscolher={setEscolhido}
          aoDecidir={decidir}
        />
      )}
    </PaginaDaAba>
  );
}
