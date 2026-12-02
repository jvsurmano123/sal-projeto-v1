import type { CurvaDisponivel, LoteDoPlanejamento, SaidaDoLote } from '@central/aplicacao';
import type { CurvaDaPremissa } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { comOrigem, decimal, inteiro, mesCurto } from '../exibicao.ts';

const LOTES_VISIVEIS = 8;
const SEM_CURVA = '';

type Mostrar = 'todos' | 'primeiros';

export type CurvasPorLote = Readonly<Record<string, CurvaDaPremissa | null>>;

export type PropsDoPesoDosLotes = {
  readonly lotes: ReadonlyArray<LoteDoPlanejamento>;
  readonly curvas: ReadonlyArray<CurvaDisponivel>;
  readonly escolhidas: CurvasPorLote;
  readonly modo: 'editar' | 'ler';
  readonly aoEscolher: (loteId: string, curva: CurvaDaPremissa | null) => void;
};

const CELULA = 'px-3 py-2 text-sm leading-[18px] text-foreground';
const NUMERO = `${CELULA} text-right tabular-nums`;
const CABECALHO = 'px-3 py-2 text-xs leading-4 font-semibold text-foreground';

function textoDaCurva(curva: CurvaDisponivel): string {
  return `${curva.grupo} · ${decimal(curva.ganhoAnualEmArrobas, 1)} @/ano`;
}

function textoDaSaida(saida: SaidaDoLote): string {
  switch (saida.situacao) {
    case 'sai':
      return `${mesCurto(saida.mes)}/${String(saida.ano)} · ${inteiro(saida.quilos)} kg`;
    case 'fica_o_ano':
      return 'fica o ano todo';
    case 'sem_curva':
      return 'fica com o peso de referência';
    case 'sem_peso':
      return 'sem pesagem';
  }
}

function SeletorDaCurva({
  lote,
  curvas,
  escolhida,
  aoEscolher,
}: {
  readonly lote: LoteDoPlanejamento;
  readonly curvas: ReadonlyArray<CurvaDisponivel>;
  readonly escolhida: CurvaDaPremissa | null;
  readonly aoEscolher: PropsDoPesoDosLotes['aoEscolher'];
}) {
  return (
    <select
      aria-label={`Curva de ganho de ${lote.nome}`}
      value={escolhida?.grupo ?? SEM_CURVA}
      onChange={(evento) => {
        const curva = curvas.find(({ grupo }) => grupo === evento.target.value);
        aoEscolher(
          lote.loteId,
          curva === undefined ? null : { grupo: curva.grupo, pesoDeVendaEmQuilos: curva.pesoDeSaidaEmQuilos },
        );
      }}
      className={`h-8 w-[200px] px-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${escolhida === null ? 'border border-dashed border-input bg-secondary text-muted-foreground' : 'border border-input bg-card'}`}
    >
      <option value={SEM_CURVA}>sem curva</option>
      {curvas.map((curva) => (
        <option key={curva.grupo} value={curva.grupo}>
          {textoDaCurva(curva)}
        </option>
      ))}
    </select>
  );
}

function PesoDeVenda({
  lote,
  escolhida,
  aoEscolher,
}: {
  readonly lote: LoteDoPlanejamento;
  readonly escolhida: CurvaDaPremissa;
  readonly aoEscolher: PropsDoPesoDosLotes['aoEscolher'];
}) {
  return (
    <span className="inline-flex h-8 border border-input bg-card focus-within:border-foreground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
      <input
        aria-label={`Peso de venda de ${lote.nome}`}
        inputMode="numeric"
        value={String(escolhida.pesoDeVendaEmQuilos)}
        onChange={(evento) => {
          aoEscolher(lote.loteId, { ...escolhida, pesoDeVendaEmQuilos: Number(evento.target.value) });
        }}
        className="w-16 bg-transparent px-2 text-right text-sm text-foreground tabular-nums outline-none"
      />
      <span className="flex items-center bg-secondary px-2 text-xs text-muted-foreground">kg</span>
    </span>
  );
}

function LinhaDoLote({
  lote,
  curvas,
  escolhida,
  modo,
  aoEscolher,
}: Omit<PropsDoPesoDosLotes, 'lotes' | 'escolhidas'> & {
  readonly lote: LoteDoPlanejamento;
  readonly escolhida: CurvaDaPremissa | null;
}) {
  const curva = curvas.find(({ grupo }) => grupo === escolhida?.grupo);
  const semSaida = lote.saida.situacao !== 'sai';
  return (
    <tr className="h-10 border-t border-border">
      <th scope="row" className={`${CELULA} text-left font-semibold`}>
        {lote.nome}
      </th>
      <td className={NUMERO}>{inteiro(lote.cabecas)}</td>
      <td className={NUMERO}>
        {lote.pesoHoje === null
          ? 'sem pesagem'
          : comOrigem(`${inteiro(lote.pesoHoje.quilos)} kg`, lote.pesoHoje.origem)}
      </td>
      <td className={CELULA}>
        {modo === 'editar' ? (
          <SeletorDaCurva lote={lote} curvas={curvas} escolhida={escolhida} aoEscolher={aoEscolher} />
        ) : (
          <span className={curva === undefined ? 'text-muted-foreground' : undefined}>
            {curva === undefined ? 'sem curva' : textoDaCurva(curva)}
          </span>
        )}
      </td>
      <td className={NUMERO}>
        {escolhida === null ? (
          <span className="text-muted-foreground">—</span>
        ) : modo === 'editar' ? (
          <PesoDeVenda lote={lote} escolhida={escolhida} aoEscolher={aoEscolher} />
        ) : (
          `${inteiro(escolhida.pesoDeVendaEmQuilos)} kg`
        )}
      </td>
      <td className={`${CELULA} ${semSaida ? 'text-muted-foreground' : ''}`}>{textoDaSaida(lote.saida)}</td>
    </tr>
  );
}

function CabecalhoDosLotes() {
  return (
    <thead className="bg-secondary">
      <tr>
        <th scope="col" className={`${CABECALHO} text-left`}>
          Lote
        </th>
        <th scope="col" className={`${CABECALHO} text-right`}>
          Cab
        </th>
        <th scope="col" className={`${CABECALHO} text-right`}>
          Peso hoje
        </th>
        <th scope="col" className={`${CABECALHO} text-left`}>
          Curva de ganho
        </th>
        <th scope="col" className={`${CABECALHO} text-right`}>
          Peso de venda
        </th>
        <th scope="col" className={`${CABECALHO} text-left`}>
          Sai da conta
        </th>
      </tr>
    </thead>
  );
}

function RodapeDosLotes({
  total,
  mostrar,
  aoAlternar,
}: {
  readonly total: number;
  readonly mostrar: Mostrar;
  readonly aoAlternar: () => void;
}) {
  return (
    <p className="flex items-center gap-1 border-t border-border px-5 pt-2.5 pb-3.5 text-[13px] leading-4 text-muted-foreground">
      {mostrar === 'todos'
        ? `Mostrando os ${inteiro(total)} lotes ·`
        : `Mostrando ${inteiro(LOTES_VISIVEIS)} de ${inteiro(total)} lotes ·`}
      <Botao variante="texto" onClick={aoAlternar}>
        {mostrar === 'todos' ? 'ver menos' : 'ver todos'}
      </Botao>
    </p>
  );
}

export function PesoDosLotes(props: PropsDoPesoDosLotes) {
  const [mostrar, setMostrar] = useState<Mostrar>('primeiros');
  const visiveis = mostrar === 'todos' ? props.lotes : props.lotes.slice(0, LOTES_VISIVEIS);
  return (
    <section aria-labelledby="titulo-do-peso-dos-lotes" className="flex flex-col border border-border bg-card">
      <div className="flex flex-col gap-0.5 px-5 pt-4 pb-3">
        <h3 id="titulo-do-peso-dos-lotes" className="text-titulo-3 font-semibold text-foreground">
          Peso projetado de cada lote
        </h3>
        <p className="text-[13px] leading-4 text-muted-foreground">
          O lote ganha peso pela curva escolhida (1 @ = 30 kg de peso vivo) e sai da conta no mês em que chega ao peso
          de venda.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <CabecalhoDosLotes />
          <tbody>
            {visiveis.map((lote) => (
              <LinhaDoLote
                key={lote.loteId}
                lote={lote}
                curvas={props.curvas}
                escolhida={props.escolhidas[lote.loteId] ?? null}
                modo={props.modo}
                aoEscolher={props.aoEscolher}
              />
            ))}
          </tbody>
        </table>
      </div>
      {props.lotes.length > LOTES_VISIVEIS ? (
        <RodapeDosLotes
          total={props.lotes.length}
          mostrar={mostrar}
          aoAlternar={() => {
            setMostrar((atual) => (atual === 'todos' ? 'primeiros' : 'todos'));
          }}
        />
      ) : null}
    </section>
  );
}
