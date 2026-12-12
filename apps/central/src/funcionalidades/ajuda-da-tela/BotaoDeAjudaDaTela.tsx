import { CircleHelp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Gaveta } from '../comum';
import type { Densidade } from './BlocosDoPop.tsx';
import { PainelDaAjudaDaTela } from './PainelDaAjudaDaTela.tsx';
import { centralDeAjudaDaRota, type CentralDeAjuda } from './rotaDaAjuda.ts';

const ESTILO_DO_BOTAO: Record<Densidade, string> = {
  escritorio:
    'size-11 border border-input bg-card hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  campo:
    'size-12 border-2 border-foreground bg-card active:bg-secondary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
};

function RodapeDaAjuda({ central, aoSair }: { readonly central: CentralDeAjuda; readonly aoSair: () => void }) {
  return (
    <Link
      to={central.para}
      onClick={aoSair}
      className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {central.rotulo}
    </Link>
  );
}

export function BotaoDeAjudaDaTela({ densidade }: { readonly densidade: Densidade }) {
  const { pathname } = useLocation();
  const [aberta, setAberta] = useState<'sim' | 'nao'>('nao');
  const [jaAbriu, setJaAbriu] = useState<'sim' | 'nao'>('nao');
  const gatilho = useRef<HTMLButtonElement>(null);
  const fechar = () => {
    setAberta('nao');
  };
  useEffect(() => {
    if (aberta === 'nao' && jaAbriu === 'sim') gatilho.current?.focus();
  }, [aberta, jaAbriu]);
  const central = centralDeAjudaDaRota(pathname, densidade);
  return (
    <>
      <button
        ref={gatilho}
        type="button"
        aria-label="Ajuda desta tela"
        aria-haspopup="dialog"
        aria-expanded={aberta === 'sim'}
        onClick={() => {
          setJaAbriu('sim');
          setAberta('sim');
        }}
        className={`inline-flex shrink-0 items-center justify-center text-foreground ${ESTILO_DO_BOTAO[densidade]}`}
      >
        <CircleHelp aria-hidden="true" size={densidade === 'campo' ? 24 : 20} />
      </button>
      {aberta === 'sim' ? (
        <Gaveta
          titulo="Como fazer nesta tela"
          aoFechar={fechar}
          {...(central === null ? {} : { rodape: <RodapeDaAjuda central={central} aoSair={fechar} /> })}
        >
          <PainelDaAjudaDaTela rota={pathname} densidade={densidade} />
        </Gaveta>
      ) : null}
    </>
  );
}
