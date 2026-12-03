import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { Marcador, textoEmReais } from '../../comum';
import type { DespesaDoConsultor, GastoDoMes } from '../tiposDasAprovacoes.ts';

const COMPROVANTE: Record<GastoDoMes['comprovante'], string> = {
  nota_fiscal: 'Nota fiscal',
  foto_do_odometro: 'Foto do odômetro',
  sem_comprovante: 'Sem comprovante',
};

function LinhaDoGasto(props: {
  readonly gasto: GastoDoMes;
  readonly marcado: 'sim' | 'nao';
  readonly aoMarcar: (id: string) => void;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2">
      <Marcador
        rotulo={props.gasto.descricao}
        checked={props.marcado === 'sim'}
        aoMudar={() => {
          props.aoMarcar(props.gasto.id);
        }}
      />
      <span className="flex items-center gap-3 text-sm">
        {props.gasto.comprovante === 'sem_comprovante' ? (
          <SeloDeStatus estado="warning" palavra="Sem comprovante" />
        ) : (
          <span className="text-muted-foreground">{COMPROVANTE[props.gasto.comprovante]}</span>
        )}
        <span className="font-semibold tabular-nums">{textoEmReais(props.gasto.valor)}</span>
      </span>
    </li>
  );
}

function ResumoDoKm({ despesa }: { readonly despesa: DespesaDoConsultor }) {
  const total = despesa.quilometros * despesa.valorPorQuilometro;
  const estimado = despesa.origemDoKm === 'estimado';
  return (
    <p className="text-sm">
      <span className="font-semibold">Km:</span> {estimado ? '≈ ' : ''}
      {despesa.quilometros.toLocaleString('pt-BR')} km × {textoEmReais(despesa.valorPorQuilometro)} ={' '}
      <span className="font-semibold tabular-nums">{textoEmReais(total)}</span>
      {estimado ? <span className="text-muted-foreground"> · falta foto do odômetro</span> : null}
    </p>
  );
}

export function PainelDeDespesas(props: {
  readonly despesa: DespesaDoConsultor;
  readonly aoDecidir: (resumo: string) => void;
}) {
  const { despesa } = props;
  const [marcados, setMarcados] = useState<ReadonlyArray<string>>([]);
  const alternar = (id: string) => {
    setMarcados((atuais) => (atuais.includes(id) ? atuais.filter((outro) => outro !== id) : [...atuais, id]));
  };
  return (
    <article className="flex flex-col gap-3 border border-border bg-card p-4 md:p-5">
      <h2 className="font-display text-titulo-2 font-semibold">
        {despesa.consultor} · {despesa.mes}
      </h2>
      <ResumoDoKm despesa={despesa} />
      <ul aria-label="Despesas do mês">
        {despesa.gastos.map((gasto) => (
          <LinhaDoGasto
            key={gasto.id}
            gasto={gasto}
            marcado={marcados.includes(gasto.id) ? 'sim' : 'nao'}
            aoMarcar={alternar}
          />
        ))}
      </ul>
      <div className="flex flex-wrap justify-end gap-3 bg-secondary p-3">
        <Botao
          variante="secundario"
          onClick={() => {
            props.aoDecidir('Relatório de reembolso em PDF pedido');
          }}
        >
          Relatório de reembolso (PDF)
        </Botao>
        <Botao
          variante="secundario"
          disabled={marcados.length === 0}
          onClick={() => {
            props.aoDecidir(`${String(marcados.length)} itens devolvidos a ${despesa.consultor}`);
          }}
        >
          Devolver itens marcados
        </Botao>
        <Botao
          onClick={() => {
            props.aoDecidir(`Mês de ${despesa.consultor} aprovado`);
          }}
        >
          Aprovar o mês
        </Botao>
      </div>
    </article>
  );
}
