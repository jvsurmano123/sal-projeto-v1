import type { LinhaDaPreviaDoUsoAtual } from '@central/aplicacao';
import { cn } from '@central/ui';
import { TriangleAlert } from 'lucide-react';
import { formatarInteiro, NOMES_DAS_CATEGORIAS } from '../textos.ts';

type PropsDaPrevia = {
  readonly linhas: ReadonlyArray<LinhaDaPreviaDoUsoAtual>;
  readonly nomeDoSuplemento: (id: string) => string;
};

const TITULO = 'shrink-0 font-body text-xs leading-4 font-semibold text-muted-foreground';
const TEXTO = 'font-body text-sm leading-5';

function EmUso({
  linha,
  nomeDoSuplemento,
}: { readonly linha: LinhaDaPreviaDoUsoAtual } & Pick<PropsDaPrevia, 'nomeDoSuplemento'>) {
  const { noPan, emUso } = linha;
  if (noPan.tipo === 'sem_suplemento') {
    return (
      <span className="flex flex-col text-muted-foreground">
        nenhum suplemento no lote
        <span className="text-xs leading-4">fica em branco para você escolher</span>
      </span>
    );
  }
  if (noPan.tipo === 'suplemento') return <span>{nomeDoSuplemento(noPan.suplemento)}</span>;
  const aviso =
    noPan.tipo === 'varios_suplementos'
      ? `${String(emUso.length)} suplementos: fica em branco para você escolher`
      : 'sem consumo de referência na fórmula: fica em branco';
  return (
    <span className="flex flex-col">
      <span>
        {emUso.map(({ suplemento, cabecas }, indice) => (
          <span key={suplemento}>
            {indice === 0 ? '' : ' e '}
            {nomeDoSuplemento(suplemento)}
            {emUso.length > 1 ? (
              <span className="text-muted-foreground">{` (${formatarInteiro(cabecas)} cab)`}</span>
            ) : null}
          </span>
        ))}
      </span>
      <span className="flex items-center gap-1 text-xs leading-4 font-semibold text-status-warning">
        <TriangleAlert aria-hidden size={12} strokeWidth={2.5} />
        {aviso}
      </span>
    </span>
  );
}

function Linha({
  linha,
  nomeDoSuplemento,
}: { readonly linha: LinhaDaPreviaDoUsoAtual } & Pick<PropsDaPrevia, 'nomeDoSuplemento'>) {
  const atencao = linha.noPan.tipo === 'varios_suplementos' || linha.noPan.tipo === 'sem_consumo_de_referencia';
  return (
    <div
      role="row"
      className={cn(
        'flex min-h-10 items-center gap-3 border-b border-border px-4 py-2',
        atencao ? 'bg-status-warning-soft' : '',
      )}
    >
      <span role="rowheader" className={cn(TEXTO, 'w-[150px] shrink-0 font-medium text-foreground')}>
        {NOMES_DAS_CATEGORIAS[linha.categoria]}
      </span>
      <span role="cell" className={cn(TEXTO, 'w-[90px] shrink-0 text-right text-foreground tabular-nums')}>
        {formatarInteiro(linha.cabecas)}
      </span>
      <span role="cell" className={cn(TEXTO, 'w-[110px] shrink-0 text-right text-muted-foreground')}>
        {linha.lotes === 1 ? '1 lote' : `${formatarInteiro(linha.lotes)} lotes`}
      </span>
      <span role="cell" className={cn(TEXTO, 'min-w-0 flex-1 text-foreground')}>
        <EmUso linha={linha} nomeDoSuplemento={nomeDoSuplemento} />
      </span>
      <span
        role="cell"
        className={cn(
          TEXTO,
          'w-[120px] shrink-0 text-right tabular-nums',
          linha.noPan.tipo === 'suplemento' ? 'font-semibold text-foreground' : 'text-muted-foreground',
        )}
      >
        {linha.noPan.tipo === 'suplemento' ? formatarInteiro(linha.noPan.consumo) : '—'}
      </span>
    </div>
  );
}

export function PreviaDoUsoAtual({ linhas, nomeDoSuplemento }: PropsDaPrevia) {
  return (
    <section
      aria-labelledby="titulo-da-previa"
      className="flex min-w-0 flex-1 basis-[480px] flex-col border border-border bg-card"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
        <h3
          id="titulo-da-previa"
          className="font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase"
        >
          Prévia · o que o app usa hoje
        </h3>
        <p className="font-body text-xs leading-4 text-muted-foreground">lotes ativos hoje</p>
      </div>
      <div className="overflow-x-auto">
        <div role="table" aria-label="Prévia do uso atual por categoria" className="flex min-w-[640px] flex-col">
          <div role="row" className="flex h-8 items-center gap-3 bg-secondary px-4">
            <span role="columnheader" className={cn(TITULO, 'w-[150px]')}>
              Categoria
            </span>
            <span role="columnheader" className={cn(TITULO, 'w-[90px] text-right')}>
              Cabeças
            </span>
            <span role="columnheader" className={cn(TITULO, 'w-[110px] text-right')}>
              Lotes
            </span>
            <span role="columnheader" className={cn(TITULO, 'min-w-0 flex-1')}>
              Suplemento em uso → no PAN
            </span>
            <span role="columnheader" className={cn(TITULO, 'w-[120px] text-right')}>
              g/cab/dia
            </span>
          </div>
          {linhas.map((linha) => (
            <Linha key={linha.categoria} linha={linha} nomeDoSuplemento={nomeDoSuplemento} />
          ))}
        </div>
      </div>
      <p className="px-4 py-3 font-body text-xs leading-4 text-muted-foreground">
        g/cab/dia = consumo de referência do suplemento (hoje, o consumo cadastrado no app). O mesmo valor vai para os
        12 meses; nada é publicado sem você revisar.
      </p>
    </section>
  );
}
