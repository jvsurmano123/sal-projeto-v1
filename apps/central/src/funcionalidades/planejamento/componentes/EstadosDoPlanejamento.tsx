import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';

const BLOCO = 'animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none';

export function EsperaDoPlanejamento() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Calculando o planejamento forrageiro…</span>
      <span aria-hidden="true" className={`h-[62px] ${BLOCO}`} />
      <div aria-hidden="true" className="flex gap-4">
        <span className={`h-[216px] grow basis-0 ${BLOCO}`} />
        <span className={`h-[216px] grow basis-0 ${BLOCO}`} />
      </div>
      <div aria-hidden="true" className="flex gap-4">
        <span className={`h-[154px] grow basis-0 ${BLOCO}`} />
        <span className={`h-[154px] grow-[0.8] basis-0 ${BLOCO}`} />
      </div>
      <span aria-hidden="true" className={`h-[136px] ${BLOCO}`} />
      <span aria-hidden="true" className={`h-[300px] ${BLOCO}`} />
    </div>
  );
}

function Vazio({
  id,
  titulo,
  texto,
  acao,
}: {
  readonly id: string;
  readonly titulo: string;
  readonly texto: string;
  readonly acao?: { readonly rotulo: string; readonly para: string };
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex max-w-[560px] flex-col items-start gap-3 border border-border bg-card px-6 py-6"
    >
      <h3 id={id} className="font-display text-titulo-2 font-semibold text-foreground">
        {titulo}
      </h3>
      <p className="text-sm leading-5 text-muted-foreground">{texto}</p>
      {acao === undefined ? null : (
        <Link
          to={acao.para}
          className="inline-flex h-10 items-center bg-primary px-4 text-sm leading-[18px] font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {acao.rotulo}
        </Link>
      )}
    </section>
  );
}

export function PlanejamentoSemPastos({ fazendaId }: { readonly fazendaId: string }) {
  return (
    <Vazio
      id="titulo-sem-pastos"
      titulo="Nenhum pasto com parâmetros"
      texto="A oferta de capim vem dos pastos com área e forrageira. Cadastre os pastos da fazenda e volte aqui."
      acao={{ rotulo: 'Ir para Pastos', para: enderecoDaFazenda(fazendaId, 'pastos') }}
    />
  );
}

export function PlanejamentoSemLotes() {
  return (
    <Vazio
      id="titulo-sem-lotes"
      titulo="Nenhum lote ativo"
      texto="A demanda de capim vem dos lotes da fazenda. Quando houver lote ativo, o planejamento mostra a sobra ou a falta de capim por época."
    />
  );
}

export function PlanejamentoSemPermissao() {
  return (
    <Vazio
      id="titulo-sem-permissao"
      titulo="Você não tem acesso ao planejamento desta fazenda"
      texto="O planejamento forrageiro é do consultor com vínculo na fazenda. Peça ao gestor para incluir você na fazenda."
    />
  );
}
