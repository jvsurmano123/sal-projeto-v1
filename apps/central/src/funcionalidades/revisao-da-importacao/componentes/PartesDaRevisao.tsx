import type { LoteSemPasto, ProgressoDaRevisao } from '@central/aplicacao';
import { SeloDeStatus } from '@central/ui';
import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { detalheDoLote, formatarNumero, plural } from '../textos.ts';

const PORCENTO = 100;

export function CabecalhoDaRevisao(props: { readonly nomeDaFazenda: string; readonly faltam: number }) {
  return (
    <header className="flex items-end justify-between gap-6">
      <div className="flex flex-col gap-1">
        <p className="font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          Cadastro · dados vindos do app atual
        </p>
        <h2 className="font-display text-titulo-1 font-semibold text-foreground">Revisão da importação</h2>
        <p className="font-body text-sm leading-[18px] text-muted-foreground">
          Complete o que o app atual não tinha. A {props.nomeDaFazenda} só entra no núcleo com tudo revisado.
        </p>
      </div>
      {props.faltam === 0 ? (
        <SeloDeStatus estado="ok" palavra="Revisão concluída" />
      ) : (
        <button
          type="button"
          disabled
          className="flex h-10 shrink-0 cursor-not-allowed items-center border border-dashed border-input bg-secondary px-4 font-body text-sm leading-[18px] font-medium text-foreground opacity-90"
        >
          Concluir revisão · faltam {formatarNumero(props.faltam)}
        </button>
      )}
    </header>
  );
}

export function CartaoDeProgresso(props: {
  readonly titulo: string;
  readonly progresso: ProgressoDaRevisao;
  readonly legenda: string;
}) {
  const { revisados, total } = props.progresso;
  const largura = total === 0 ? PORCENTO : Math.round((revisados / total) * PORCENTO);
  return (
    <section
      aria-label={props.titulo}
      className="flex flex-1 basis-0 flex-col gap-2 border border-border bg-card px-5 py-4"
    >
      <div className="flex items-baseline justify-between">
        <h3 className="font-body text-sm leading-[18px] font-semibold text-foreground">{props.titulo}</h3>
        <p className="font-body text-sm leading-[18px] text-foreground tabular-nums">
          <span className="font-semibold">{formatarNumero(revisados)}</span> de {formatarNumero(total)}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={props.titulo}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={revisados}
        className="flex h-2 shrink-0 bg-secondary"
      >
        <div className="bg-primary" style={{ width: `${String(largura)}%` }} />
      </div>
      <p className="font-body text-rotulo text-muted-foreground">{props.legenda}</p>
    </section>
  );
}

export function AvisoDosLotesSemPasto({ lotes }: { readonly lotes: ReadonlyArray<LoteSemPasto> }) {
  if (lotes.length === 0) return null;
  return (
    <section
      aria-label="Lotes em pasto desconhecido"
      className="flex gap-2 border-l-3 border-status-warning bg-status-warning-soft p-3"
    >
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-warning" />
      <div className="flex flex-col gap-0.5">
        <h3 className="font-body text-sm leading-5 font-semibold text-status-warning">
          {plural(lotes.length, 'lote em pasto que não existe na Central', 'lotes em pasto que não existe na Central')}
        </h3>
        <ul className="font-body text-rotulo text-foreground">
          {lotes.map((lote) => (
            <li key={lote.loteId}>
              "{lote.noAppAtual.nome}" · {detalheDoLote(lote.noAppAtual)}
            </li>
          ))}
        </ul>
        <p className="font-body text-rotulo text-muted-foreground">
          Ficam fora da lotação até o lote ir para um pasto cadastrado.
        </p>
      </div>
    </section>
  );
}

export type FiltroDaTabela = 'todos' | 'so_os_que_faltam';

export function CartaoDaTabela(props: {
  readonly titulo: string;
  readonly explicacao: string;
  readonly mostrando: number;
  readonly total: number;
  readonly filtro: FiltroDaTabela;
  readonly aoMudarFiltro: (filtro: FiltroDaTabela) => void;
  readonly children: ReactNode;
}) {
  const proximo: FiltroDaTabela = props.filtro === 'todos' ? 'so_os_que_faltam' : 'todos';
  return (
    <section aria-label={props.titulo} className="flex flex-col border border-border bg-card">
      <div className="flex items-baseline justify-between gap-4 px-5 pt-4 pb-3">
        <h3 className="font-body text-titulo-3 font-semibold text-foreground">{props.titulo}</h3>
        <p className="font-body text-rotulo text-muted-foreground">{props.explicacao}</p>
      </div>
      {props.children}
      <p className="border-t border-border px-5 pt-2.5 pb-3.5 font-body text-rotulo text-muted-foreground">
        Mostrando {formatarNumero(props.mostrando)} de {formatarNumero(props.total)} ·{' '}
        <button
          type="button"
          aria-pressed={props.filtro === 'so_os_que_faltam'}
          onClick={() => {
            props.aoMudarFiltro(proximo);
          }}
          className="cursor-pointer font-medium text-primary hover:underline"
        >
          {props.filtro === 'todos' ? 'Só os que faltam' : 'Mostrar todos'}
        </button>
      </p>
    </section>
  );
}

export function CabecalhoDaColuna(props: { readonly largura?: string; readonly children: ReactNode }) {
  return (
    <th
      scope="col"
      className={`bg-secondary px-2 py-2 text-left font-body text-xs leading-4 font-semibold text-foreground first:pl-5 last:pr-5 ${props.largura ?? ''}`}
    >
      {props.children}
    </th>
  );
}

export function CelulaDaLinha({ children }: { readonly children: ReactNode }) {
  return <td className="border-t border-border px-2 py-2 align-middle first:pl-5 last:pr-5">{children}</td>;
}

export function NoAppAtual(props: { readonly titulo: string; readonly detalhe: string }) {
  return (
    <div className="flex flex-col">
      <span className="font-body text-sm leading-5 font-semibold text-foreground tabular-nums">{props.titulo}</span>
      <span className="font-body text-xs leading-4 text-muted-foreground tabular-nums">{props.detalhe}</span>
    </div>
  );
}

export function TextoDaSituacao(props: {
  readonly tom: 'falta' | 'neutro' | 'erro';
  readonly texto: string;
  readonly detalhe?: string | undefined;
}) {
  const cor = props.tom === 'neutro' ? 'text-muted-foreground' : 'text-destructive';
  return (
    <div className="flex flex-col" role={props.tom === 'erro' ? 'alert' : undefined}>
      <span className={`font-body text-rotulo leading-5 tabular-nums ${cor}`}>{props.texto}</span>
      {props.detalhe === undefined ? null : (
        <span className="font-body text-xs leading-5 text-muted-foreground tabular-nums">{props.detalhe}</span>
      )}
    </div>
  );
}
