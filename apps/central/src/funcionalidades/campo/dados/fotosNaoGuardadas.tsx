import type { ComandoDeGuardarFotoNoCampo } from '@central/aplicacao';
import { TriangleAlert } from 'lucide-react';
import { createContext, use, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { SEM_LOCALIZACAO, type BuscaDaLocalizacao } from '../componentes/localizacaoDoAparelho.ts';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';

type FotoTirada = Pick<ComandoDeGuardarFotoNoCampo, 'fazendaId' | 'eventoId' | 'jpegBase64'>;
type GuardarFoto = (foto: FotoTirada, localizacao: BuscaDaLocalizacao) => Promise<void>;
type NaoGuardada = {
  readonly foto: FotoTirada;
  readonly localizacao: BuscaDaLocalizacao;
  readonly aoGuardar?: () => void;
};
type GuardarFotoAntes = {
  readonly gravar: (tirada: NaoGuardada) => Promise<boolean>;
  readonly avisar: (tirada: NaoGuardada) => void;
};

const Contexto = createContext<(GuardarFotoAntes & { readonly guardar: GuardarFoto }) | null>(null);

const BOTAO =
  'flex min-h-14 grow items-center justify-center px-4 text-base font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground aria-disabled:opacity-60';

function useGravacao() {
  const { guardarFotoNoCampo, completarLocalizacaoDaFoto } = useCasosDoCampo();
  return useCallback(
    async ({ foto, localizacao }: NaoGuardada): Promise<boolean> => {
      const conhecida = localizacao.conhecida();
      const guardada = await guardarFotoNoCampo({ ...foto, ...(conhecida ?? SEM_LOCALIZACAO) }).catch(() => null);
      if (guardada?.ok !== true) return false;
      if (conhecida !== null) return true;
      void localizacao.chegada
        .then((chegou) =>
          chegou.latitude === null ? undefined : completarLocalizacaoDaFoto(guardada.valor.id, chegou),
        )
        .catch(() => undefined);
      return true;
    },
    [guardarFotoNoCampo, completarLocalizacaoDaFoto],
  );
}

type PropsDoAviso = {
  readonly guardando: boolean;
  readonly anuncio: number;
  readonly aoTentar: () => void;
  readonly aoDesistir: () => void;
};

function AvisoDeFotoNaoGuardada({ guardando, anuncio, aoTentar, aoDesistir }: PropsDoAviso) {
  return (
    <section
      aria-label="Foto não guardada"
      className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-3 border-t-2 border-destructive bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] font-body text-base leading-5.5 text-foreground shadow-sobreposta"
    >
      <p key={anuncio} role="alert" className="flex items-start gap-2 font-semibold text-status-danger">
        <TriangleAlert aria-hidden="true" size={20} className="shrink-0" />O lançamento foi guardado, mas a foto não.
      </p>
      <p>Libere espaço no celular e tente de novo. Se sair desta tela sem guardar, a foto se perde.</p>
      <div className="flex flex-col gap-2 min-[380px]:flex-row">
        <button
          type="button"
          aria-disabled={guardando}
          onClick={aoDesistir}
          className={`${BOTAO} border-2 border-foreground bg-card`}
        >
          Ficar sem a foto
        </button>
        <button
          type="button"
          aria-disabled={guardando}
          aria-busy={guardando}
          onClick={aoTentar}
          className={`${BOTAO} bg-primary text-primary-foreground`}
        >
          {guardando ? 'Guardando…' : 'Tentar de novo'}
        </button>
      </div>
    </section>
  );
}

function useNaoGuardadas() {
  const gravar = useGravacao();
  const [fila, setFila] = useState<ReadonlyArray<NaoGuardada>>([]);
  const [guardando, setGuardando] = useState(false);
  const [anuncio, setAnuncio] = useState(0);
  const ocupado = useRef(false);
  const avisar = useCallback((tirada: NaoGuardada) => {
    setFila((atuais) => [...atuais, tirada]);
  }, []);
  const guardar = useCallback<GuardarFoto>(
    async (foto, localizacao) => {
      const tirada = { foto, localizacao };
      if (!(await gravar(tirada))) avisar(tirada);
    },
    [gravar, avisar],
  );
  const retirar = (tirada: NaoGuardada) => {
    setFila((atuais) => atuais.filter((atual) => atual !== tirada));
  };
  const tentar = async (tirada: NaoGuardada) => {
    if (ocupado.current) return;
    ocupado.current = true;
    setGuardando(true);
    const guardou = await gravar(tirada);
    ocupado.current = false;
    setGuardando(false);
    setAnuncio((atual) => atual + 1);
    if (!guardou) return;
    retirar(tirada);
    tirada.aoGuardar?.();
  };
  const desistir = (tirada: NaoGuardada) => {
    if (ocupado.current) return;
    setAnuncio((atual) => atual + 1);
    retirar(tirada);
  };
  const acesso = useMemo(() => ({ guardar, gravar, avisar }), [guardar, gravar, avisar]);
  return { acesso, primeira: fila[0], guardando, anuncio, tentar, desistir };
}

export function ProvedorDasFotos({ children }: { readonly children: ReactNode }) {
  const { acesso, primeira, guardando, anuncio, tentar, desistir } = useNaoGuardadas();
  return (
    <Contexto value={acesso}>
      {children}
      {primeira === undefined ? null : (
        <AvisoDeFotoNaoGuardada
          guardando={guardando}
          anuncio={anuncio}
          aoTentar={() => void tentar(primeira)}
          aoDesistir={() => {
            desistir(primeira);
          }}
        />
      )}
    </Contexto>
  );
}

export function useGuardarFotoAntes(): GuardarFotoAntes {
  const acesso = use(Contexto);
  if (acesso === null) throw new Error('A foto precisa estar dentro do ProvedorDasFotos.');
  return acesso;
}

export function useGuardarFoto(): GuardarFoto {
  const acesso = use(Contexto);
  if (acesso === null) throw new Error('useGuardarFoto precisa estar dentro do ProvedorDasFotos.');
  return acesso.guardar;
}
