import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';

const BLOCO = 'animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none';

export function EsperaDaLotacao() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Calculando a lotação…</span>
      <span aria-hidden="true" className={`h-[62px] ${BLOCO}`} />
      <div aria-hidden="true" className="flex gap-4">
        <span className={`h-[220px] grow-[1.3] basis-0 ${BLOCO}`} />
        <span className={`h-[220px] grow basis-0 ${BLOCO}`} />
        <span className={`h-[220px] grow-[0.8] basis-0 ${BLOCO}`} />
      </div>
      <div aria-hidden="true" className="flex gap-4">
        <span className={`h-[84px] grow basis-0 ${BLOCO}`} />
        <span className={`h-[84px] grow basis-0 ${BLOCO}`} />
      </div>
      <span aria-hidden="true" className={`h-[360px] ${BLOCO}`} />
    </div>
  );
}

export function LotacaoSemPastos({ fazendaId }: { readonly fazendaId: string }) {
  return (
    <section
      aria-labelledby="titulo-sem-pastos"
      className="flex max-w-[560px] flex-col items-start gap-3 border border-border bg-card px-6 py-6"
    >
      <h3 id="titulo-sem-pastos" className="font-display text-titulo-2 font-semibold text-foreground">
        Nenhum pasto cadastrado
      </h3>
      <p className="text-sm leading-5 text-muted-foreground">
        A lotação precisa dos pastos com a área e a forrageira. Cadastre os pastos da fazenda e volte aqui.
      </p>
      <Link
        to={enderecoDaFazenda(fazendaId, 'pastos')}
        className="inline-flex h-10 items-center bg-primary px-4 text-sm leading-[18px] font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Ir para Pastos
      </Link>
    </section>
  );
}

export function LotacaoSemPermissao() {
  return (
    <section
      aria-labelledby="titulo-sem-permissao"
      className="flex max-w-[560px] flex-col gap-2 border border-border bg-card px-6 py-6"
    >
      <h3 id="titulo-sem-permissao" className="font-display text-titulo-2 font-semibold text-foreground">
        Você não tem acesso à lotação desta fazenda
      </h3>
      <p className="text-sm leading-5 text-muted-foreground">
        A lotação é do consultor com vínculo na fazenda. Peça ao gestor para incluir você na fazenda.
      </p>
    </section>
  );
}
