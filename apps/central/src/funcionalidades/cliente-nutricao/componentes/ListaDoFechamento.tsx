import type { CategoriaDoFechamentoDaTelaDeNutricao, DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { SeloDeStatus, cn } from '@central/ui';
import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { totaisDoFechamento } from './calculosDoFechamento.ts';
import { inteiro, percentualComSinal, variacaoEmPercentual } from './formatar.ts';
import { LinhaDoIncompleto, SeloDeIncompleto, ValorAproximado } from './MarcaDeIncompleto.tsx';

function LotesDaCategoria(props: {
  readonly categoria: CategoriaDoFechamentoDaTelaDeNutricao;
  readonly fazendaId: string;
  readonly incompleto: 'sim' | 'nao';
  readonly diasDoIncompleto: number;
}) {
  return (
    <ul className="bg-card">
      {props.categoria.lotes.map((lote) => (
        <li key={lote.id} className="flex min-h-11 items-center justify-between gap-2 border-t border-border px-3 py-2">
          <span className="flex flex-col text-sm">
            <span>
              {lote.id} · {lote.nome}
            </span>
            <span className="text-[13px] text-muted-foreground">
              {inteiro(lote.cabecas)} cab ·{' '}
              <Link
                to={`${enderecoDaFazenda(props.fazendaId, 'lotes')}/${lote.id}`}
                aria-label={`Abrir ${lote.id} (lista)`}
                className="inline-flex min-h-11 items-center text-primary"
              >
                Abrir ›
              </Link>
            </span>
          </span>
          <span className="flex items-center gap-1.5 tabular-nums">
            <ValorAproximado valor={inteiro(lote.realGramas)} incompleto={props.incompleto} />
            <span className="font-semibold text-status-danger">
              {percentualComSinal(variacaoEmPercentual(lote.realGramas, lote.alvoGramas))}
            </span>
            {props.incompleto === 'sim' ? (
              <SeloDeIncompleto dias={props.diasDoIncompleto} fazendaId={props.fazendaId} />
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

function CartaoDaCategoria({
  categoria,
  aberta,
  alternar,
  fazendaId,
  incompleto,
  diasDoIncompleto,
}: {
  readonly categoria: CategoriaDoFechamentoDaTelaDeNutricao;
  readonly aberta: 'sim' | 'nao';
  readonly alternar: (id: string) => void;
  readonly fazendaId: string;
  readonly incompleto: 'sim' | 'nao';
  readonly diasDoIncompleto: number;
}) {
  const variacao = variacaoEmPercentual(categoria.realGramas, categoria.alvoGramas);
  const fora = Math.abs(variacao) > categoria.toleranciaPct;
  return (
    <li className={cn('border-t border-border', categoria.situacao === 'danger' && 'bg-status-danger-soft')}>
      <button
        type="button"
        disabled={categoria.lotes.length === 0}
        aria-expanded={categoria.lotes.length === 0 ? undefined : aberta === 'sim'}
        aria-label={`${categoria.nome}, ${inteiro(categoria.realGramas)} de ${inteiro(categoria.alvoGramas)} g`}
        onClick={() => {
          alternar(categoria.id);
        }}
        className="flex min-h-14 w-full cursor-pointer flex-col gap-1 p-3 text-left"
      >
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">{categoria.nome}</span>
          <span className="flex items-center gap-1.5 tabular-nums">
            <ValorAproximado valor={inteiro(categoria.realGramas)} incompleto={incompleto} />
            <span>/ {inteiro(categoria.alvoGramas)}</span>
            <span className={cn('font-semibold', fora && 'text-status-danger')}>{percentualComSinal(variacao)}</span>
          </span>
        </span>
        <span className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
          <span>
            {categoria.suplemento} · {inteiro(categoria.cabecas)} cab · tol. ±{categoria.toleranciaPct}%
          </span>
          <SeloDeStatus estado={categoria.situacao} />
        </span>
        {incompleto === 'sim' ? <LinhaDoIncompleto dias={diasDoIncompleto} /> : null}
      </button>
      {aberta === 'sim' ? (
        <LotesDaCategoria
          categoria={categoria}
          fazendaId={fazendaId}
          incompleto={incompleto}
          diasDoIncompleto={diasDoIncompleto}
        />
      ) : null}
    </li>
  );
}

export function ListaDoFechamento(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly fazendaId: string;
  readonly abertas: readonly string[];
  readonly alternar: (id: string) => void;
}) {
  const totais = totaisDoFechamento(props.conteudo);
  const incompleto = props.conteudo.completo === 'nao' ? ('sim' as const) : ('nao' as const);
  return (
    <ul aria-label="Fechamento por categoria (lista)" className="border border-t-0 border-border bg-card lg:hidden">
      <li className="flex justify-between bg-secondary px-3 py-2 text-xs font-semibold">
        <span>Categoria</span>
        <span>real / alvo g · var.</span>
      </li>
      {props.conteudo.categorias.map((categoria) => (
        <CartaoDaCategoria
          key={categoria.id}
          categoria={categoria}
          fazendaId={props.fazendaId}
          alternar={props.alternar}
          aberta={props.abertas.includes(categoria.id) ? 'sim' : 'nao'}
          incompleto={incompleto}
          diasDoIncompleto={props.conteudo.lancamentosAtrasados}
        />
      ))}
      <li className="flex justify-between border-t-2 border-foreground p-3 font-semibold">
        <span>Total · {inteiro(totais.cabecas)} cab</span>
        <span className="flex items-center gap-1.5 tabular-nums">
          <ValorAproximado valor={inteiro(totais.realGramas)} incompleto={incompleto} />
          <span>/ {inteiro(totais.alvoGramas)}</span>
          <span>{percentualComSinal(totais.variacaoPct)}</span>
          {incompleto === 'sim' ? (
            <SeloDeIncompleto dias={props.conteudo.lancamentosAtrasados} fazendaId={props.fazendaId} />
          ) : null}
        </span>
      </li>
    </ul>
  );
}
