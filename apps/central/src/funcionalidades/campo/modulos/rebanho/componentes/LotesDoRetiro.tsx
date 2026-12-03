import type { ItemDaFila } from '@central/aplicacao';
import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { cabecasDoLote } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { Users } from 'lucide-react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { numero } from '../../../componentes/formatos.ts';
import { dataCurta, nomeDoPasto, pesoDoLote, seloDoLote, type SeloDoLote } from '../apoioDoRebanho.ts';

export type PropsLotesDoRetiro = {
  readonly foto: PacoteDoCampo;
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly fila: ReadonlyArray<ItemDaFila>;
};

function textoDoPeso(lote: LoteDoCampo): string {
  const peso = pesoDoLote(lote);
  if (peso === null) return 'sem pesagem';
  if (peso === 'parcial') return 'pesagem parcial';
  return `${numero(peso.medio, 1)} kg médio (pesagem ${dataCurta(peso.dia)})`;
}

function Selo({ selo }: { readonly selo: SeloDoLote }) {
  if (selo === 'com_problema') return <SeloDeStatus estado="danger" palavra="Com problema" />;
  if (selo === 'nao_enviado') return <SeloDeStatus estado="offline" palavra="Não enviado" />;
  return null;
}

export function LotesDoRetiro({ foto, lotes, fila }: PropsLotesDoRetiro) {
  return (
    <section aria-label="Lotes do retiro" className="flex flex-col">
      <h2 className="py-2 font-body text-base leading-5 font-semibold tracking-widest uppercase">Lotes do retiro</h2>
      {lotes.length === 0 ? (
        <EstadoDoCampo icone={Users} titulo="Nenhum lote ativo">
          Este retiro ainda não tem lote com animais.
        </EstadoDoCampo>
      ) : (
        <ul>
          {lotes.map((lote) => (
            <li
              key={lote.id}
              className="flex min-h-15 items-center justify-between gap-2.5 border-b border-border py-2 last:border-b-0"
            >
              <span className="flex min-w-0 flex-col text-base leading-5">
                <span className="font-semibold">{`${lote.nome} · ${nomeDoPasto(foto, lote.pastoId)}`}</span>
                <span>{`${numero(cabecasDoLote(lote))} cab · ${textoDoPeso(lote)}`}</span>
              </span>
              <Selo selo={seloDoLote(fila, lote.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
