import type { ItemDaFila } from '@central/aplicacao';
import type { ACaminhoNosRetiros, LoteACaminho, LoteDoCampo, PacoteDoCampo } from '@central/dominio';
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
  readonly aCaminho?: ACaminhoNosRetiros;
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

function nomeDoRetiro(foto: PacoteDoCampo, retiroId: string | null): string {
  return foto.retiros.find(({ id }) => id === retiroId)?.nome ?? 'outro retiro';
}

function textoDaPartida(lote: LoteACaminho, destino: string): string {
  const base = `a caminho do retiro ${destino}`;
  return lote.ficamNaOrigem === 0 ? base : `${base} · ${numero(lote.ficamNaOrigem)} cab ficam aguardando`;
}

function LoteACaminhoNaLista({ texto, lote }: { readonly texto: string; readonly lote: LoteACaminho }) {
  return (
    <li className="flex min-h-15 items-center justify-between gap-2.5 border-b border-dashed border-border py-2 last:border-b-0">
      <span className="flex min-w-0 flex-col text-base leading-5">
        <span className="font-semibold">{lote.nome}</span>
        <span>{`${numero(lote.cabecas)} cab · ${texto}`}</span>
      </span>
      <SeloDeStatus estado="info" palavra="A caminho" />
    </li>
  );
}

function ACaminho({ foto, aCaminho }: { readonly foto: PacoteDoCampo; readonly aCaminho: ACaminhoNosRetiros }) {
  const { partindo, chegando } = aCaminho;
  if (partindo.length === 0 && chegando.length === 0) return null;
  return (
    <section aria-label="Gado a caminho" className="flex flex-col">
      <h2 className="py-2 font-body text-base leading-5 font-semibold tracking-widest uppercase">A caminho</h2>
      <p className="text-base leading-5">Não conta nos pastos até o retiro de destino receber.</p>
      <ul>
        {partindo.map((lote) => (
          <LoteACaminhoNaLista
            key={lote.eventoId}
            lote={lote}
            texto={textoDaPartida(lote, nomeDoRetiro(foto, lote.retiroDeDestinoId))}
          />
        ))}
        {chegando.map((lote) => (
          <LoteACaminhoNaLista
            key={lote.eventoId}
            lote={lote}
            texto={`vindo do retiro ${nomeDoRetiro(foto, lote.retiroDeOrigemId)}`}
          />
        ))}
      </ul>
    </section>
  );
}

export function LotesDoRetiro({ foto, lotes, fila, aCaminho }: PropsLotesDoRetiro) {
  return (
    <>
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
      {aCaminho === undefined ? null : <ACaminho foto={foto} aCaminho={aCaminho} />}
    </>
  );
}
