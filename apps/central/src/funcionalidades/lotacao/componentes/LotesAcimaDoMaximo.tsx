import type { LoteAcimaDoMaximo } from '@central/aplicacao';
import type { ClasseDeTamanhoDeLote } from '@central/dominio';
import { comSinal, inteiro } from '../exibicao.ts';

const NOME_DA_CLASSE: Readonly<Record<ClasseDeTamanhoDeLote, string>> = {
  bezerros: 'Bezerros',
  garrotes: 'Garrotes',
  engorda: 'Bois (engorda)',
  bezerras: 'Bezerras',
  novilhas_vacas: 'Novilhas e vacas',
};

export function LotesAcimaDoMaximo({
  lotes,
  lotesAtivos,
}: {
  readonly lotes: ReadonlyArray<LoteAcimaDoMaximo>;
  readonly lotesAtivos: number;
}) {
  return (
    <section
      aria-labelledby="titulo-dos-lotes-acima"
      className="flex flex-col border border-border bg-card md:w-[424px] md:shrink-0"
    >
      <div className="flex items-baseline justify-between px-5 pt-4 pb-2.5">
        <h3 id="titulo-dos-lotes-acima" className="text-titulo-3 font-semibold text-foreground">
          Lotes acima do máximo
        </h3>
        <p className="text-[13px] leading-4 text-muted-foreground tabular-nums">{`${String(lotes.length)} de ${String(lotesAtivos)}`}</p>
      </div>
      {lotes.length === 0 ? (
        <p className="border-t border-border px-5 py-2 text-sm leading-5 text-muted-foreground">
          Nenhum lote acima do máximo.
        </p>
      ) : (
        <ul>
          {lotes.map((lote) => (
            <li
              key={lote.loteId}
              className="flex items-center gap-3 border-t border-border px-5 py-2 text-sm leading-5 tabular-nums"
            >
              <span className="grow basis-0 font-medium text-foreground">{`${lote.nome} · ${NOME_DA_CLASSE[lote.classe]}`}</span>
              <span className="w-[90px] shrink-0 text-right text-foreground">{`${inteiro(lote.cabecas)} de ${inteiro(lote.limite)}`}</span>
              <span className="w-12 shrink-0 text-right font-semibold text-status-danger">
                {comSinal(lote.excesso)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="px-5 pt-2 pb-3.5 text-xs leading-4 text-muted-foreground">
        Máximo pela categoria do lote · padrão Máxima, ajustável na fazenda
      </p>
    </section>
  );
}
