import { popsDaTela, popsDoPublico, type ProcedimentoOperacional } from '@central/dominio';
import { WifiOff } from 'lucide-react';
import { useCasosDeUso } from '../../app/ProvedorDeCasosDeUso';
import { AvisoDeFalha, useLeitura } from '../comum';
import { BlocosDoPop, type Densidade } from './BlocosDoPop.tsx';
import { publicoDaRota } from './rotaDaAjuda.ts';
import { referenciaDoPop } from './temasDaAjuda.ts';
import { useConexaoDoNavegador } from './useConexaoDoNavegador.ts';

const TEXTO_DO_ESTADO: Record<Densidade, string> = {
  escritorio: 'text-sm leading-5',
  campo: 'text-base leading-6',
};

function SemInternet({ densidade }: { readonly densidade: Densidade }) {
  return (
    <p
      role="status"
      className={`flex items-center gap-2 border-l-3 border-status-offline bg-status-offline-soft p-3 font-semibold text-foreground ${TEXTO_DO_ESTADO[densidade]}`}
    >
      <WifiOff aria-hidden="true" size={20} className="shrink-0" />O passo a passo precisa de internet.
    </p>
  );
}

function Esqueleto() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">Abrindo o passo a passo…</span>
      {['h-6 w-2/3', 'h-4 w-1/3', 'h-20', 'h-20'].map((forma) => (
        <span
          key={forma}
          aria-hidden="true"
          className={`${forma} animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none`}
        />
      ))}
    </div>
  );
}

function SemPassoAPasso({ densidade }: { readonly densidade: Densidade }) {
  return (
    <p
      role="status"
      className={`border border-dashed border-muted-foreground bg-secondary p-4 text-foreground ${TEXTO_DO_ESTADO[densidade]}`}
    >
      Ainda sem passo a passo para esta tela
    </p>
  );
}

function PopDaTela(props: {
  readonly pop: ProcedimentoOperacional;
  readonly versao: number | null;
  readonly densidade: Densidade;
}) {
  const { pop } = props;
  return (
    <article aria-label={pop.titulo} className="flex flex-col gap-3">
      <header className="flex flex-col gap-0.5">
        <h3 className="text-titulo-3 font-semibold text-foreground">{pop.titulo}</h3>
        <p className="text-xs leading-4 text-muted-foreground tabular-nums">{referenciaDoPop(pop, props.versao)}</p>
      </header>
      <BlocosDoPop blocos={pop.blocos} densidade={props.densidade} />
    </article>
  );
}

export function PainelDaAjudaDaTela(props: { readonly rota: string; readonly densidade: Densidade }) {
  const { ajuda } = useCasosDeUso();
  const conexao = useConexaoDoNavegador();
  const { situacao, atualizar } = useLeitura(ajuda.lerPopsPublicados);
  if (conexao === 'offline') return <SemInternet densidade={props.densidade} />;
  if (situacao.tipo === 'carregando') return <Esqueleto />;
  if (situacao.tipo === 'falhou') {
    if (situacao.erro.codigo === 'sem_conexao') return <SemInternet densidade={props.densidade} />;
    return <AvisoDeFalha erro={situacao.erro} aoTentar={atualizar} />;
  }
  const { versao, pops } = situacao.valor;
  const daTela = popsDaTela(popsDoPublico(pops, publicoDaRota(props.rota)), props.rota);
  if (daTela.length === 0) return <SemPassoAPasso densidade={props.densidade} />;
  return (
    <div className="flex flex-col gap-6">
      {daTela.map((pop) => (
        <PopDaTela key={pop.codigo} pop={pop} versao={versao} densidade={props.densidade} />
      ))}
    </div>
  );
}
