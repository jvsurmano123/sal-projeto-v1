import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { caminhoNaFazenda } from '../../casca';
import { Cartao } from '../../comum';
import { BarrasDeChuva, CartaoDoIndicador, QuadroDeCotacoes } from '../componentes/BlocosDoInicio.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { InicioDaFazenda } from '../tipos.ts';

export const prancheta = 'T-400' as const;

function ParaVoce({ inicio }: { readonly inicio: InicioDaFazenda }) {
  const { fazenda, aprova } = usePermissoes();
  const ir = (trecho: string) => caminhoNaFazenda(fazenda.fazendaId, trecho);
  return (
    <section aria-label="Para você" className="grid gap-px border border-border bg-border md:grid-cols-3">
      {aprova ? (
        <Link to={ir('aprovacoes')} className="flex flex-col gap-1 bg-card p-4 text-sm hover:bg-secondary">
          <span className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">Esperando você</span>
          <span className="font-semibold">{inicio.aprovacoesPendentes} aprovações</span>
          <span className="text-primary">Abrir aprovações →</span>
        </Link>
      ) : null}
      <Link to={ir('entregas')} className="flex flex-col gap-1 bg-card p-4 text-sm hover:bg-secondary">
        <span className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">Entrega nova</span>
        <span className="font-semibold">{inicio.entregaNova}</span>
        <span className="text-primary">Ler entrega →</span>
      </Link>
      <Link to={ir('acoes')} className="flex flex-col gap-1 bg-card p-4 text-sm hover:bg-secondary">
        <span className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">Suas ações</span>
        <span className="font-semibold">
          {inicio.acoesAbertas} abertas · {inicio.acoesVencidas} vencidas
        </span>
        <span className="text-primary">Ver ações →</span>
      </Link>
    </section>
  );
}

function CorpoDoInicio({ inicio }: { readonly inicio: InicioDaFazenda }) {
  const { fazenda, vePreco } = usePermissoes();
  return (
    <>
      <ParaVoce inicio={inicio} />
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <BarrasDeChuva inicio={inicio} />
        {vePreco ? <QuadroDeCotacoes cotacoes={inicio.cotacoes} /> : null}
      </div>
      <h2 className="font-display text-titulo-2 font-semibold">PBC da fazenda</h2>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {inicio.indicadores.map((indicador) => (
          <CartaoDoIndicador key={indicador.id} indicador={indicador} fazendaId={fazenda.fazendaId} />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Comentários da consultora">
          <p className="text-sm">{inicio.comentario.texto}</p>
          <p className="text-[13px] text-muted-foreground">
            {inicio.comentario.autor} · {inicio.comentario.quando}
          </p>
        </Cartao>
        <Cartao titulo="Entregas recebidas">
          <ul className="flex flex-col gap-1 text-sm">
            {inicio.entregas.map((entrega) => (
              <li key={entrega.id} className="flex justify-between gap-2">
                <span>{entrega.titulo}</span>
                <span className="text-muted-foreground">{entrega.estado}</span>
              </li>
            ))}
          </ul>
        </Cartao>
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
