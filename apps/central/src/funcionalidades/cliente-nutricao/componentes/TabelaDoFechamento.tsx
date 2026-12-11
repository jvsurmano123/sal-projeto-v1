import type { CategoriaDoFechamentoDaTelaDeNutricao, DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { SeloDeStatus, cn } from '@central/ui';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Fragment } from 'react';
import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { totaisDoFechamento } from './calculosDoFechamento.ts';
import { CelulaDoCusto, CelulaDoReal } from './CelulasDoFechamento.tsx';
import { decimal, inteiro, percentualComSinal, variacaoEmPercentual } from './formatar.ts';

type Alternar = (id: string) => void;

function ClasseDaVariacao({ real, alvo, toleranciaPct }: { real: number; alvo: number; toleranciaPct: number }) {
  const variacao = variacaoEmPercentual(real, alvo);
  const fora = Math.abs(variacao) > toleranciaPct;
  return (
    <span className={cn('font-semibold', fora ? 'text-status-danger' : 'text-foreground')}>
      {percentualComSinal(variacao)}
    </span>
  );
}

function NomeDaCategoria(props: {
  readonly categoria: CategoriaDoFechamentoDaTelaDeNutricao;
  readonly aberta: 'sim' | 'nao';
  readonly alternar: Alternar;
}) {
  const { categoria } = props;
  if (categoria.lotes.length === 0) return <span className="pl-5 font-semibold">{categoria.nome}</span>;
  const Seta = props.aberta === 'sim' ? ChevronDown : ChevronRight;
  return (
    <button
      type="button"
      aria-expanded={props.aberta === 'sim'}
      onClick={() => {
        props.alternar(categoria.id);
      }}
      className="inline-flex min-h-11 cursor-pointer items-center gap-1 font-semibold lg:min-h-0"
    >
      <Seta aria-hidden="true" className="size-4" />
      {categoria.nome}
    </button>
  );
}

function LinhasDeLote(props: {
  readonly categoria: CategoriaDoFechamentoDaTelaDeNutricao;
  readonly fazendaId: string;
  readonly mostrarReais: 'sim' | 'nao';
  readonly incompleto: 'sim' | 'nao';
  readonly diasDoIncompleto: number;
}) {
  return props.categoria.lotes.map((lote) => (
    <tr key={lote.id} className="border-t border-border text-muted-foreground">
      <td className="py-2 pr-3 pl-8">
        {lote.id} · {lote.nome}
      </td>
      <td className="px-3">{lote.cocho}</td>
      <td className="px-3 text-right tabular-nums">{inteiro(lote.cabecas)}</td>
      <td className="px-3 text-right tabular-nums">{inteiro(lote.alvoGramas)}</td>
      <CelulaDoReal
        valor={lote.realGramas}
        incompleto={props.incompleto}
        diasDoIncompleto={props.diasDoIncompleto}
        fazendaId={props.fazendaId}
        destaque="nao"
      />
      <td className="px-3 text-right tabular-nums">
        <ClasseDaVariacao real={lote.realGramas} alvo={lote.alvoGramas} toleranciaPct={0} />
      </td>
      <td />
      <CelulaDoCusto valor={null} origem={props.categoria.origemDoCusto} mostrar={props.mostrarReais} />
      <td className="px-3">
        <Link
          to={`${enderecoDaFazenda(props.fazendaId, 'lotes')}/${lote.id}`}
          aria-label={`Abrir ${lote.id}`}
          className="text-primary hover:underline"
        >
          Abrir ›
        </Link>
      </td>
    </tr>
  ));
}

function LinhaDaCategoria(props: {
  readonly categoria: CategoriaDoFechamentoDaTelaDeNutricao;
  readonly mostrarReais: 'sim' | 'nao';
  readonly incompleto: 'sim' | 'nao';
  readonly diasDoIncompleto: number;
  readonly fazendaId: string;
  readonly aberta: 'sim' | 'nao';
  readonly alternar: Alternar;
}) {
  const { categoria } = props;
  return (
    <tr className={cn('border-t border-border', categoria.situacao === 'danger' && 'bg-status-danger-soft')}>
      <td className="py-2 pr-3 pl-3">
        <NomeDaCategoria categoria={categoria} aberta={props.aberta} alternar={props.alternar} />
      </td>
      <td className="px-3">{categoria.suplemento}</td>
      <td className="px-3 text-right tabular-nums">{inteiro(categoria.cabecas)}</td>
      <td className="px-3 text-right tabular-nums">{inteiro(categoria.alvoGramas)}</td>
      <CelulaDoReal
        valor={categoria.realGramas}
        incompleto={props.incompleto}
        diasDoIncompleto={props.diasDoIncompleto}
        fazendaId={props.fazendaId}
        destaque="sim"
      />
      <td className="px-3 text-right tabular-nums">
        <ClasseDaVariacao
          real={categoria.realGramas}
          alvo={categoria.alvoGramas}
          toleranciaPct={categoria.toleranciaPct}
        />
      </td>
      <td className="px-3 text-right text-muted-foreground tabular-nums">±{categoria.toleranciaPct}%</td>
      <CelulaDoCusto
        valor={
          props.mostrarReais === 'sim'
            ? `${decimal(categoria.custoRealCabDia, 2)} / ${decimal(categoria.custoPlanejadoCabDia, 2)}`
            : null
        }
        origem={categoria.origemDoCusto}
        mostrar={props.mostrarReais}
      />
      <td className="px-3">
        <SeloDeStatus estado={categoria.situacao} />
      </td>
    </tr>
  );
}

function CabecalhoDaTabela(props: { readonly mostrarReais: 'sim' | 'nao' }) {
  return (
    <thead className="bg-secondary text-xs leading-4">
      <tr>
        {['Categoria · lote', 'Suplemento', 'Cab', 'Alvo g', 'Real g', 'Var.', 'Toler.', 'R$/cab/dia', 'Situação'].map(
          (titulo, indice) => (
            <th
              key={titulo}
              scope="col"
              className={cn('px-3 py-2.5 font-semibold', indice >= 2 && indice <= 7 && 'text-right')}
            >
              {titulo === 'R$/cab/dia' && props.mostrarReais === 'nao' ? '' : titulo}
            </th>
          ),
        )}
      </tr>
    </thead>
  );
}

function TotalDaTabela(props: { readonly conteudo: DadosDoFechamentoDaTelaDeNutricao; readonly fazendaId: string }) {
  const totais = totaisDoFechamento(props.conteudo);
  const incompleto = props.conteudo.completo === 'nao' ? ('sim' as const) : ('nao' as const);
  return (
    <tfoot>
      <tr className="border-t-2 border-foreground font-semibold">
        <td className="px-3 py-3">Total da fazenda</td>
        <td />
        <td className="px-3 text-right tabular-nums">{inteiro(totais.cabecas)}</td>
        <td className="px-3 text-right tabular-nums">{inteiro(totais.alvoGramas)}</td>
        <CelulaDoReal
          valor={totais.realGramas}
          incompleto={incompleto}
          diasDoIncompleto={props.conteudo.lancamentosAtrasados}
          fazendaId={props.fazendaId}
          destaque="nao"
        />
        <td className="px-3 text-right tabular-nums">{percentualComSinal(totais.variacaoPct)}</td>
        <td />
        <CelulaDoCusto
          valor={
            props.conteudo.podeVerReais === 'sim'
              ? `${decimal(totais.custoRealCabDia, 2)} / ${decimal(totais.custoPlanejadoCabDia, 2)}`
              : null
          }
          origem={props.conteudo.origemDoCustoDoTotal}
          mostrar={props.conteudo.podeVerReais}
        />
        <td />
      </tr>
    </tfoot>
  );
}

export function TabelaDoFechamento(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly fazendaId: string;
  readonly abertas: readonly string[];
  readonly alternar: Alternar;
}) {
  const { conteudo } = props;
  const incompleto = conteudo.completo === 'nao' ? ('sim' as const) : ('nao' as const);
  return (
    <div className="hidden overflow-x-auto border border-border bg-card lg:block">
      <table aria-label="Fechamento por categoria" className="w-full border-collapse text-left text-sm leading-5">
        <CabecalhoDaTabela mostrarReais={conteudo.podeVerReais} />
        <tbody>
          {conteudo.categorias.map((categoria) => {
            const aberta = props.abertas.includes(categoria.id) ? 'sim' : 'nao';
            return (
              <Fragment key={categoria.id}>
                <LinhaDaCategoria
                  categoria={categoria}
                  mostrarReais={conteudo.podeVerReais}
                  incompleto={incompleto}
                  diasDoIncompleto={conteudo.lancamentosAtrasados}
                  fazendaId={props.fazendaId}
                  aberta={aberta}
                  alternar={props.alternar}
                />
                {aberta === 'sim' ? (
                  <LinhasDeLote
                    categoria={categoria}
                    fazendaId={props.fazendaId}
                    mostrarReais={conteudo.podeVerReais}
                    incompleto={incompleto}
                    diasDoIncompleto={conteudo.lancamentosAtrasados}
                  />
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
        <TotalDaTabela conteudo={conteudo} fazendaId={props.fazendaId} />
      </table>
    </div>
  );
}
