import type { ResumoDoPan } from '@central/aplicacao';
import type { CategoriaAnimal } from '@central/dominio';
import { cn } from '@central/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Fragment, type KeyboardEvent } from 'react';
import {
  chaveDoAlvo,
  explicarConsumoInvalido,
  TEXTO_SEM_SUPLEMENTACAO,
  type AlvoDaGrade,
  type CelulaInvalida,
} from '../entrada.ts';
import { celulaDoMes, exibirPlano, type CelulaExibida } from '../exibicao.ts';
import { formatarInteiro, MESES, NOMES_DAS_CATEGORIAS, nomeDoMes } from '../textos.ts';
import { CampoDaCelula, type EventosDaCelula } from './CelulaDaGrade.tsx';

export type PropsDaGradeNoCelular = {
  readonly resumo: ResumoDoPan;
  readonly categorias: ReadonlyArray<CategoriaAnimal>;
  readonly categoria: CategoriaAnimal;
  readonly nomeDoSuplemento: (id: string) => string;
  readonly invalidas: ReadonlyMap<string, CelulaInvalida>;
  readonly mesesDasAguas: ReadonlySet<number>;
  readonly eventos: EventosDaCelula;
  readonly aoTrocarCategoria: (categoria: CategoriaAnimal) => void;
};

const ESTILO_DO_VALOR =
  'w-full bg-transparent text-right font-body text-[15px] leading-[18px] font-semibold text-foreground tabular-nums outline-none';

function faixaDeCabecas(resumo: ResumoDoPan, categoria: CategoriaAnimal): string {
  const cabecas = resumo.versao.celulas
    .filter((celula) => celula.categoria === categoria)
    .map((celula) => celula.cabecas);
  const menor = Math.min(...cabecas);
  const maior = Math.max(...cabecas);
  return menor === maior
    ? `${formatarInteiro(menor)} cab`
    : `${formatarInteiro(menor)} – ${formatarInteiro(maior)} cab`;
}

function SeletorDeCategoria(props: PropsDaGradeNoCelular) {
  const { categorias, categoria, resumo, invalidas, aoTrocarCategoria } = props;
  const indice = categorias.indexOf(categoria);
  const anterior = categorias[indice - 1];
  const proxima = categorias[indice + 1];
  const quantasInvalidas = [...invalidas.keys()].filter((chave) => chave.includes(`:${categoria}:`)).length;
  const semPlano = resumo.pendencias.filter((pendencia) => pendencia.categoria === categoria).length;
  const seta = 'flex size-11 shrink-0 items-center justify-center text-foreground disabled:opacity-50';
  return (
    <div className="flex h-[52px] items-center gap-2 border border-input bg-card px-1">
      <button
        type="button"
        aria-label="Categoria anterior"
        disabled={anterior === undefined}
        onClick={() => {
          if (anterior !== undefined) aoTrocarCategoria(anterior);
        }}
        className={seta}
      >
        <ChevronLeft aria-hidden size={20} />
      </button>
      <div aria-live="polite" className="flex min-w-0 flex-1 flex-col items-center text-center font-body">
        <p className="text-base leading-5 font-semibold text-foreground">
          {NOMES_DAS_CATEGORIAS[categoria]}
          {quantasInvalidas > 0 ? (
            <span className="text-[13px] text-destructive">{` · ${String(quantasInvalidas)} ${quantasInvalidas === 1 ? 'inválida' : 'inválidas'}`}</span>
          ) : null}
          {quantasInvalidas === 0 && semPlano > 0 ? (
            <span className="text-[13px] text-destructive">{` · ${String(semPlano)} sem plano`}</span>
          ) : null}
        </p>
        <p className="text-xs leading-4 text-muted-foreground">
          {`${String(indice + 1)} de ${String(categorias.length)} categorias · ${faixaDeCabecas(resumo, categoria)}`}
        </p>
      </div>
      <button
        type="button"
        aria-label="Próxima categoria"
        disabled={proxima === undefined}
        onClick={() => {
          if (proxima !== undefined) aoTrocarCategoria(proxima);
        }}
        className={seta}
      >
        <ChevronRight aria-hidden size={20} />
      </button>
    </div>
  );
}

function FaixaDaEpoca({ aguas }: { readonly aguas: 'sim' | 'nao' }) {
  return (
    <div
      role="row"
      className={cn(
        'px-3.5 py-1 font-body text-xs leading-4 font-semibold',
        aguas === 'sim' ? 'bg-status-info-soft text-status-info' : 'bg-status-warning-soft text-status-warning',
      )}
    >
      <span role="cell">{aguas === 'sim' ? 'Águas' : 'Seca'}</span>
    </div>
  );
}

function textoDoSuplemento(exibida: CelulaExibida): string {
  if (exibida.aparencia === 'sem_plano') return `sem plano · ${exibida.detalhe ?? ''}`;
  if (exibida.aparencia === 'sem_cabecas') return '0 cab';
  if (exibida.texto === TEXTO_SEM_SUPLEMENTACAO) return 'sem suplementação';
  return exibida.legenda;
}

function irParaOMes(evento: KeyboardEvent<HTMLDivElement>, alvo: AlvoDaGrade) {
  if (evento.key !== 'Enter') return;
  evento.preventDefault();
  const passo = evento.shiftKey ? -1 : 1;
  const proximo = { ...alvo, mes: alvo.mes + passo };
  evento.currentTarget.parentElement?.querySelector<HTMLInputElement>(`[data-alvo="${chaveDoAlvo(proximo)}"]`)?.focus();
}

type PropsDoMes = {
  readonly alvo: AlvoDaGrade;
  readonly exibida: CelulaExibida;
  readonly invalida: CelulaInvalida | undefined;
  readonly eventos: EventosDaCelula;
};

function fundoDoMes(exibida: CelulaExibida): string {
  if (exibida.aparencia === 'invalida' || exibida.aparencia === 'sem_plano') return 'bg-status-danger-soft py-2';
  return exibida.aparencia === 'alterada' ? 'bg-status-warning-soft' : '';
}

function corDoSuplemento(exibida: CelulaExibida): string {
  if (exibida.aparencia === 'sem_plano') return 'font-semibold text-destructive';
  return exibida.aparencia === 'invalida' ? 'text-foreground' : 'text-muted-foreground';
}

function ValorDoMes({ alvo, exibida, eventos }: Omit<PropsDoMes, 'invalida'>) {
  const perigo = exibida.aparencia === 'invalida' || exibida.aparencia === 'sem_plano';
  return (
    <span
      role="cell"
      className={cn(
        'flex h-10 w-24 shrink-0 items-center px-2.5 focus-within:border-2 focus-within:border-primary',
        perigo ? 'border-2 border-destructive bg-card' : 'border border-transparent',
      )}
    >
      <CampoDaCelula
        alvo={alvo}
        rotulo={`${NOMES_DAS_CATEGORIAS[alvo.categoria]} · ${nomeDoMes(alvo.mes)} · g/cab/dia`}
        texto={exibida.texto}
        invalida={exibida.aparencia === 'invalida' ? 'sim' : 'nao'}
        eventos={eventos}
        className={ESTILO_DO_VALOR}
      />
    </span>
  );
}

function MesNoCelular({ alvo, exibida, invalida, eventos }: PropsDoMes) {
  return (
    <div
      role="row"
      onKeyDownCapture={(evento) => {
        irParaOMes(evento, alvo);
      }}
      className={cn('flex flex-col gap-1.5 border-t border-border px-3.5', fundoDoMes(exibida))}
    >
      <div className="flex min-h-10 items-center gap-2">
        <span role="rowheader" className="w-10 shrink-0 font-body text-sm leading-[18px] text-foreground">
          {nomeDoMes(alvo.mes)}
        </span>
        <span role="cell" className={cn('min-w-0 flex-1 font-body text-[13px] leading-4', corDoSuplemento(exibida))}>
          {exibida.aparencia === 'alterada' ? <span aria-hidden="true">• </span> : null}
          {textoDoSuplemento(exibida)}
        </span>
        <ValorDoMes alvo={alvo} exibida={exibida} eventos={eventos} />
      </div>
      {invalida === undefined ? null : (
        <p className="font-body text-[13px] leading-[18px] text-destructive">
          {`✕ ${explicarConsumoInvalido(invalida.texto, invalida.motivo)}`}
        </p>
      )}
    </div>
  );
}

export function GradeDoPanNoCelular(props: PropsDaGradeNoCelular) {
  const { resumo, categoria, invalidas, mesesDasAguas, nomeDoSuplemento, eventos } = props;
  return (
    <div className="flex flex-col gap-4">
      <SeletorDeCategoria {...props} />
      <div
        role="table"
        aria-label={`PAN ${String(resumo.versao.ano)} · ${NOMES_DAS_CATEGORIAS[categoria]} mês a mês`}
        className="flex flex-col border border-border bg-card"
      >
        <div
          role="row"
          className="flex items-center gap-2 bg-secondary px-3.5 py-1.5 font-body text-xs leading-4 font-semibold text-muted-foreground"
        >
          <span role="columnheader" className="w-10 shrink-0">
            Mês
          </span>
          <span role="columnheader" className="flex-1">
            Suplemento
          </span>
          <span role="columnheader" className="w-24 shrink-0 text-right">
            g/cab/dia
          </span>
        </div>
        {MESES.map((mes) => {
          const alvo = { linha: 'plano', categoria, mes } as const;
          const invalida = invalidas.get(chaveDoAlvo(alvo));
          const exibida = exibirPlano(celulaDoMes(resumo.versao, categoria, mes), {
            invalida,
            alteracao: resumo.alteracoes.find((alterada) => alterada.categoria === categoria && alterada.mes === mes),
            nomeDoSuplemento,
          });
          const aguas = mesesDasAguas.has(mes);
          const mudouDeEpoca = mes === 1 || aguas !== mesesDasAguas.has(mes - 1);
          return (
            <Fragment key={mes}>
              {mudouDeEpoca ? <FaixaDaEpoca aguas={aguas ? 'sim' : 'nao'} /> : null}
              <MesNoCelular alvo={alvo} exibida={exibida} invalida={invalida} eventos={eventos} />
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
