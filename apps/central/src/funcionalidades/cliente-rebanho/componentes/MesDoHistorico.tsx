import type { EventoDoRebanhoDaTelaDeRebanho, MesDoHistoricoDaTelaDeRebanho } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { TabelaDeLeitura, type ColunaDeLeitura } from '../../cliente/index.ts';
import { inteiro } from './formatar.ts';
import { SeloDoLote } from './SeloDoLote.tsx';

const TIPOS = {
  nascimento: 'Nascimento',
  morte: 'Morte',
  transferencia: 'Transferência',
  ajuste: 'Ajuste',
} as const;

function colunasDoHistorico(aoAgir: () => void): readonly ColunaDeLeitura<EventoDoRebanhoDaTelaDeRebanho>[] {
  return [
    { id: 'dia', titulo: 'Dia', tipo: 'texto', celula: (evento) => evento.dia },
    { id: 'tipo', titulo: 'Tipo', tipo: 'texto', celula: (evento) => TIPOS[evento.tipo] },
    { id: 'lote', titulo: 'Lote', tipo: 'texto', celula: (evento) => evento.lote },
    { id: 'detalhe', titulo: 'Detalhe', tipo: 'texto', celula: (evento) => evento.detalhe },
    { id: 'qtd', titulo: 'Qtd', tipo: 'numero', celula: (evento) => inteiro(evento.quantidade) },
    { id: 'pasto', titulo: 'Pasto', tipo: 'texto', celula: (evento) => evento.pasto },
    { id: 'por', titulo: 'Registrado por', tipo: 'texto', celula: (evento) => evento.registradoPor },
    { id: 'envio', titulo: 'Envio', tipo: 'texto', celula: (evento) => <SeloDoLote situacao={evento.envio} /> },
    {
      id: 'acao',
      titulo: 'Ação',
      tipo: 'texto',
      celula: (evento) =>
        evento.acao === null ? (
          '—'
        ) : (
          <Botao variante="texto" aria-label={`${evento.acao} evento de ${evento.dia}`} onClick={aoAgir}>
            {evento.acao}
          </Botao>
        ),
    },
  ];
}

export function MesDoHistorico(props: {
  readonly mes: MesDoHistoricoDaTelaDeRebanho;
  readonly eventos: readonly EventoDoRebanhoDaTelaDeRebanho[];
  readonly abertoNoInicio: 'sim' | 'nao';
  readonly aoAgir: () => void;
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
          colunas={colunasDoHistorico(props.aoAgir)}
        />
      ) : null}
    </section>
  );
}
