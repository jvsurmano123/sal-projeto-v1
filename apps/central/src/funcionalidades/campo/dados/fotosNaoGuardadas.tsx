import type { ComandoDeGuardarFotoNoCampo } from '@central/aplicacao';
import { TriangleAlert } from 'lucide-react';
import { createContext, use, useCallback, useState, type ReactNode } from 'react';
import { SEM_LOCALIZACAO, type BuscaDaLocalizacao } from '../componentes/localizacaoDoAparelho.ts';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';

type FotoTirada = Pick<ComandoDeGuardarFotoNoCampo, 'fazendaId' | 'eventoId' | 'jpegBase64'>;
type GuardarFoto = (foto: FotoTirada, localizacao: BuscaDaLocalizacao) => Promise<void>;
type NaoGuardada = { readonly foto: FotoTirada; readonly localizacao: BuscaDaLocalizacao };

const Contexto = createContext<GuardarFoto | null>(null);

const BOTAO =
  'flex min-h-14 grow items-center justify-center px-4 text-base font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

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

function AvisoDeFotoNaoGuardada(props: { readonly aoTentar: () => void; readonly aoDesistir: () => void }) {
  return (
    <section
      aria-label="Foto não guardada"
      className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-3 border-t-2 border-destructive bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] font-body text-base leading-5.5 text-foreground shadow-sobreposta"
    >
      <p role="alert" className="flex items-start gap-2 font-semibold text-status-danger">
        <TriangleAlert aria-hidden="true" size={20} className="shrink-0" />O lançamento foi guardado, mas a foto não.
      </p>
      <p>Libere espaço no celular e tente de novo. Se sair desta tela sem guardar, a foto se perde.</p>
      <div className="flex flex-col gap-2 min-[380px]:flex-row">
        <button type="button" onClick={props.aoDesistir} className={`${BOTAO} border-2 border-foreground bg-card`}>
          Ficar sem a foto
        </button>
        <button type="button" onClick={props.aoTentar} className={`${BOTAO} bg-primary text-primary-foreground`}>
          Tentar de novo
        </button>
      </div>
    </section>
  );
}

export function ProvedorDasFotos({ children }: { readonly children: ReactNode }) {
  const gravar = useGravacao();
  const [naoGuardadas, setNaoGuardadas] = useState<ReadonlyArray<NaoGuardada>>([]);
  const guardar = useCallback<GuardarFoto>(
    async (foto, localizacao) => {
      const tirada = { foto, localizacao };
      if (!(await gravar(tirada))) setNaoGuardadas((atuais) => [...atuais, tirada]);
    },
    [gravar],
  );
  const [primeira] = naoGuardadas;
  const retirar = (tirada: NaoGuardada) => {
    setNaoGuardadas((atuais) => atuais.filter((atual) => atual !== tirada));
  };
  return (
    <Contexto value={guardar}>
      {children}
      {primeira === undefined ? null : (
        <AvisoDeFotoNaoGuardada
          aoTentar={() => {
            void gravar(primeira).then((guardou) => {
              if (guardou) retirar(primeira);
            });
          }}
          aoDesistir={() => {
            retirar(primeira);
          }}
        />
      )}
    </Contexto>
  );
}

export function useGuardarFoto(): GuardarFoto {
  const guardar = use(Contexto);
  if (guardar === null) throw new Error('useGuardarFoto precisa estar dentro do ProvedorDasFotos.');
  return guardar;
}
