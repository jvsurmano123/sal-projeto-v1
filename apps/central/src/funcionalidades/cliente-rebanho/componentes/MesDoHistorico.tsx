import type { EventoDoRebanhoDaTelaDeRebanho, MesDoHistoricoDaTelaDeRebanho } from '@central/aplicacao';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { TabelaDeLeitura, type ColunaDeLeitura } from '../../cliente/index.ts';
import { inteiro } from './formatar.ts';
import { TIPO_DO_EVENTO } from './rotulosDoRebanho.ts';
import { DecisaoDaRevisao, type AoDecidirOEvento } from './DecisaoDaRevisao.tsx';
import { SeloDoLote } from './SeloDoLote.tsx';

export type DecisaoNoHistorico = {
  readonly enviando: 'sim' | 'nao';
  readonly aoDecidir: AoDecidirOEvento;
  readonly podeDecidir: (evento: EventoDoRebanhoDaTelaDeRebanho) => boolean;
};

function colunaDaRevisao(decisao: DecisaoNoHistorico): ColunaDeLeitura<EventoDoRebanhoDaTelaDeRebanho> {
  return {
    id: 'revisao',
    titulo: 'Revisão',
    tipo: 'texto',
    celula: (evento) => (
      <DecisaoDaRevisao
        evento={evento}
        enviando={decisao.enviando}
        aoDecidir={decisao.aoDecidir}
        podeDecidir={decisao.podeDecidir}
      />
    ),
  };
}

function colunasDoHistorico(
  decisao: DecisaoNoHistorico | null,
): readonly ColunaDeLeitura<EventoDoRebanhoDaTelaDeRebanho>[] {
  const fixas: readonly ColunaDeLeitura<EventoDoRebanhoDaTelaDeRebanho>[] = [
    { id: 'dia', titulo: 'Dia', tipo: 'texto', celula: (evento) => evento.dia },
    { id: 'tipo', titulo: 'Tipo', tipo: 'texto', celula: (evento) => TIPO_DO_EVENTO[evento.tipo] },
    { id: 'lote', titulo: 'Lote', tipo: 'texto', celula: (evento) => evento.lote },
    { id: 'detalhe', titulo: 'Detalhe', tipo: 'texto', celula: (evento) => evento.detalhe },
    { id: 'qtd', titulo: 'Qtd', tipo: 'numero', celula: (evento) => inteiro(evento.quantidade) },
    { id: 'pasto', titulo: 'Pasto', tipo: 'texto', celula: (evento) => evento.pasto },
    { id: 'por', titulo: 'Registrado por', tipo: 'texto', celula: (evento) => evento.registradoPor },
    { id: 'envio', titulo: 'Envio', tipo: 'texto', celula: (evento) => <SeloDoLote situacao={evento.envio} /> },
  ];
  return decisao === null ? fixas : [...fixas, colunaDaRevisao(decisao)];
}

export function MesDoHistorico(props: {
  readonly mes: MesDoHistoricoDaTelaDeRebanho;
  readonly eventos: readonly EventoDoRebanhoDaTelaDeRebanho[];
  readonly abertoNoInicio: 'sim' | 'nao';
  readonly decisao: DecisaoNoHistorico | null;
}) {
  const [aberto, setAberto] = useState<'sim' | 'nao'>(props.abertoNoInicio);
  const { mes } = props;
  const Seta = aberto === 'sim' ? ChevronDown : ChevronRight;
  return (
    <section className="border border-border bg-card">
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={aberto === 'sim'}
          onClick={() => {
            setAberto(aberto === 'sim' ? 'nao' : 'sim');
          }}
          className="flex min-h-11 w-full cursor-pointer flex-wrap items-center justify-between gap-2 bg-secondary px-4 text-sm"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Seta aria-hidden="true" className="size-4" />
            {mes.rotulo}
          </span>
          <span className="text-[13px] text-muted-foreground">
            {mes.eventos} eventos · {mes.nascimentos} nascimentos · {mes.mortes} mortes
          </span>
        </button>
      </h3>
      {aberto === 'sim' ? (
        <TabelaDeLeitura
          rotulo={`Eventos de ${mes.rotulo}`}
          chaveDaLinha={(evento) => evento.id}
          vazio="Nenhum evento com esses filtros."
          linhas={props.eventos}
          colunas={colunasDoHistorico(props.decisao)}
        />
      ) : null}
    </section>
  );
}
