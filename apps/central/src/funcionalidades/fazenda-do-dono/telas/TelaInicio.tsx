import { FileCheck, ListChecks, ShieldCheck, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { caminhoNaFazenda } from '../../casca';
import { CartaoComoFoi } from '../componentes/CartaoComoFoi.tsx';
import { CartaoDeSecao } from '../componentes/CartaoDeSecao.tsx';
import { BarrasDeChuva, CartaoDoIndicador, QuadroDeCotacoes } from '../componentes/BlocosDoInicio.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { InicioDaFazenda } from '../tipos.ts';

export const prancheta = 'T-400' as const;

type PecaDoParaVoce = {
  readonly Icone: LucideIcon;
  readonly cor: string;
  readonly titulo: string;
  readonly destaque: string;
  readonly resto?: string;
  readonly acao: string;
  readonly trecho: string;
  readonly borda: string;
};

function Peca({ peca, fazendaId }: { readonly peca: PecaDoParaVoce; readonly fazendaId: string }) {
  const { Icone } = peca;
  return (
    <Link
      to={caminhoNaFazenda(fazendaId, peca.trecho)}
      className={`flex flex-col gap-1.5 bg-card px-5 py-4 hover:bg-secondary ${peca.borda}`}
    >
      <span
        className={`flex items-center gap-1.5 text-xs leading-4 font-semibold tracking-[0.1em] uppercase ${peca.cor}`}
      >
        <Icone aria-hidden="true" className="size-4" />
        {peca.titulo}
      </span>
      <span className="text-[15px] leading-[22px]">
        <span className="font-semibold">{peca.destaque}</span>
        {peca.resto}
      </span>
      <span className="text-sm leading-5 font-medium text-primary">{peca.acao}</span>
    </Link>
  );
}

function ParaVoce({ inicio }: { readonly inicio: InicioDaFazenda }) {
  const { fazenda, aprova } = usePermissoes();
  const aprovacoes: PecaDoParaVoce = {
    Icone: ShieldCheck,
    cor: 'text-status-danger',
    titulo: 'Esperando você',
    destaque: `${String(inicio.aprovacoesPendentes)} aprovações`,
    acao: 'Abrir aprovações →',
    trecho: 'aprovacoes',
    borda: 'border-l-3 border-l-status-danger',
  };
  const entrega: PecaDoParaVoce = {
    Icone: FileCheck,
    cor: 'text-status-info',
    titulo: 'Entrega nova',
    destaque: inicio.entregaNova,
    acao: 'Ler entrega →',
    trecho: 'entregas',
    borda: '',
  };
  const acoes: PecaDoParaVoce = {
    Icone: ListChecks,
    cor: 'text-status-warning',
    titulo: 'Suas ações',
    destaque: `${String(inicio.acoesAbertas)} abertas`,
    resto: ` · ${String(inicio.acoesVencidas)} vencidas`,
    acao: 'Ver ações →',
    trecho: 'acoes',
    borda: '',
  };
  const pecas = aprova ? [aprovacoes, entrega, acoes] : [entrega, acoes];
  return (
    <section aria-label="Para você" className="grid gap-px border border-border bg-border md:grid-cols-3">
      {pecas.map((peca) => (
        <Peca key={peca.trecho} peca={peca} fazendaId={fazenda.fazendaId} />
      ))}
    </section>
  );
}

function EstadoDaEntrega({ estado }: { readonly estado: string }) {
  const cor = estado.startsWith('Entregue')
    ? 'bg-status-info-soft text-status-info'
    : 'bg-status-ok-soft text-status-ok';
  return <span className={`rounded-[3px] px-2.5 py-1 text-[13px] leading-4 font-medium ${cor}`}>{estado}</span>;
}

function CorpoDoInicio({ inicio }: { readonly inicio: InicioDaFazenda }) {
  const { fazenda, vePreco } = usePermissoes();
  return (
    <>
      <ParaVoce inicio={inicio} />
      <CartaoComoFoi />
      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <BarrasDeChuva />
        {vePreco ? <QuadroDeCotacoes /> : null}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="font-display text-titulo-2 font-semibold">PBC da fazenda</h2>
        <span className="text-[13px] leading-[18px] text-muted-foreground">sem as visões internas da Máxima</span>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {inicio.indicadores.map((indicador) => (
          <CartaoDoIndicador key={indicador.id} indicador={indicador} fazendaId={fazenda.fazendaId} />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
        <CartaoDeSecao titulo="Comentários da consultora">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm leading-5">{inicio.comentario.texto}</p>
            <p className="text-xs leading-4 text-muted-foreground">
              {inicio.comentario.autor} · {inicio.comentario.quando}
            </p>
          </div>
        </CartaoDeSecao>
        <CartaoDeSecao
          titulo="Entregas recebidas"
          acao={
            <Link to={caminhoNaFazenda(fazenda.fazendaId, 'entregas')} className="text-[13px] font-medium text-primary">
              Ver todas →
            </Link>
          }
        >
          <ul className="flex flex-col gap-2 text-sm leading-5">
            {inicio.entregas.map((entrega) => (
              <li key={entrega.id} className="flex items-center justify-between gap-2">
                <span>{entrega.titulo}</span>
                <EstadoDaEntrega estado={entrega.estado} />
              </li>
            ))}
          </ul>
        </CartaoDeSecao>
      </div>
    </>
  );
}

export function TelaInicio() {
  const { exemplos } = useCasosDeUso();
  const { fazenda } = usePermissoes();
  return (
    <TelaDaFazenda ler={exemplos.fazenda.lerInicio} area="Início · PBC" titulo={fazenda.nome}>
      {(inicio) => <CorpoDoInicio inicio={inicio} />}
    </TelaDaFazenda>
  );
}
