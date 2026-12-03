import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { cabecasDoLote } from '@central/dominio';
import { cn } from '@central/ui';
import { CircleCheck, Search } from 'lucide-react';
import { useState } from 'react';
import { numero } from '../../../componentes/formatos.ts';
import { nomeDoPasto } from '../apoioDoRebanho.ts';

export type PropsPassoOrigem = {
  readonly foto: PacoteDoCampo;
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly loteId: string;
  readonly aoEscolher: (loteId: string) => void;
};

type PropsCartao = {
  readonly foto: PacoteDoCampo;
  readonly lote: LoteDoCampo;
  readonly escolhido: boolean;
  readonly aoEscolher: (loteId: string) => void;
};

function detalheDoLote(foto: PacoteDoCampo, lote: LoteDoCampo): string {
  const area = foto.pastos.find(({ id }) => id === lote.pastoId)?.areaHa ?? null;
  const base = `${lote.nome} · ${numero(cabecasDoLote(lote))} cab`;
  return area === null ? base : `${base} · ${numero(area)} ha`;
}

function CartaoDeOrigem({ foto, lote, escolhido, aoEscolher }: PropsCartao) {
  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col gap-1 border-2 p-3.5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground',
        escolhido ? 'border-primary bg-status-ok-soft' : 'border-foreground bg-card',
      )}
    >
      <input
        type="radio"
        name="lote-de-origem"
        checked={escolhido}
        onChange={() => {
          aoEscolher(lote.id);
        }}
        className="sr-only"
      />
      <span className="flex items-center justify-between gap-2">
        <span className="text-[17px] leading-5.5 font-semibold">{nomeDoPasto(foto, lote.pastoId)}</span>
        {escolhido ? <CircleCheck aria-hidden="true" size={22} className="shrink-0 text-primary" /> : null}
      </span>
      <span className="text-base leading-5">{detalheDoLote(foto, lote)}</span>
    </label>
  );
}

export function PassoOrigem({ foto, lotes, loteId, aoEscolher }: PropsPassoOrigem) {
  const [busca, setBusca] = useState('');
  const termo = busca.trim().toLowerCase();
  const visiveis = lotes.filter((lote) =>
    `${nomeDoPasto(foto, lote.pastoId)} ${lote.nome}`.toLowerCase().includes(termo),
  );
  const escolhido = lotes.find(({ id }) => id === loteId);
  return (
    <div className="flex flex-col gap-2.5">
      <h2 className="font-body text-lg leading-5.5 font-semibold">De onde sai o gado?</h2>
      <label className="flex h-14 items-center gap-2.5 border-2 border-input bg-card px-3.5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground">
        <Search aria-hidden="true" size={20} className="shrink-0" />
        <input
          type="search"
          aria-label="Buscar pasto"
          placeholder="Buscar pasto…"
          value={busca}
          onChange={(evento) => {
            setBusca(evento.target.value);
          }}
          className="min-w-0 grow bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
      </label>
      <fieldset className="flex flex-col gap-2.5">
        <legend className="sr-only">Pasto de origem</legend>
        {visiveis.map((lote) => (
          <CartaoDeOrigem
            key={lote.id}
            foto={foto}
            lote={lote}
            escolhido={lote.id === loteId}
            aoEscolher={aoEscolher}
          />
        ))}
      </fieldset>
      {escolhido === undefined ? null : (
        <p className="flex flex-col gap-1 border border-border bg-card p-3 text-base leading-5">
          <span>Lote que será transferido</span>
          <span className="text-[17px] leading-5.5 font-semibold">{`${escolhido.nome} · ${numero(cabecasDoLote(escolhido))} cab`}</span>
        </p>
      )}
    </div>
  );
}
