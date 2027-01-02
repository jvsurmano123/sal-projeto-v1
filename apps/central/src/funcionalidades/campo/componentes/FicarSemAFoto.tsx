import { podeFicarSemAFoto, type FotoNoAparelho, type FotoPendente } from '@central/aplicacao';
import { useState } from 'react';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';

const BOTAO =
  'flex min-h-14 w-full items-center justify-center border-2 border-foreground bg-card px-4 text-base font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground active:bg-secondary disabled:opacity-60';

type Decisao = {
  readonly foto: Pick<FotoPendente, 'id' | 'eventoId'>;
  readonly lancamentoId: string;
  readonly aoFicarSem: () => void;
};

type Passo = 'parado' | 'confirmando' | 'salvando' | 'falhou';

function useFicarSemAFoto({ foto, lancamentoId, aoFicarSem }: Decisao) {
  const { perfil, fazendaId, campo, online, sincronizar } = useFazendaNoCampo();
  const { ficarSemAFoto } = useCasosDoCampo();
  const [passo, setPasso] = useState<Passo>('parado');
  const confirmar = async () => {
    setPasso('salvando');
    const autor = { usuario: perfil.usuario, autorNome: perfil.nome ?? null, fazendaId, diaFato: campo.hoje };
    const feito = await ficarSemAFoto({ ...autor, foto, lancamentoId }).catch(() => null);
    if (feito?.ok !== true) {
      setPasso('falhou');
      return;
    }
    if (online) void sincronizar();
    aoFicarSem();
  };
  return { passo, setPasso, confirmar };
}

function Escolha(decisao: Decisao) {
  const { passo, setPasso, confirmar } = useFicarSemAFoto(decisao);
  if (passo === 'parado')
    return (
      <button
        type="button"
        className={BOTAO}
        onClick={() => {
          setPasso('confirmando');
        }}
      >
        Ficar sem a foto
      </button>
    );
  return (
    <div role="group" aria-label="Ficar sem a foto" className="flex flex-col gap-2">
      <p role="status" className="text-base leading-5.5">
        A resposta continua como está. A foto sai deste aparelho e não dá para desfazer.
      </p>
      <button
        type="button"
        className={BOTAO}
        disabled={passo === 'salvando'}
        onClick={() => {
          setPasso('parado');
        }}
      >
        Cancelar
      </button>
      <button type="button" className={BOTAO} disabled={passo === 'salvando'} onClick={() => void confirmar()}>
        {passo === 'salvando' ? 'Guardando…' : 'Confirmar: ficar sem a foto'}
      </button>
      {passo === 'falhou' ? (
        <p role="alert" className="text-base leading-5 text-destructive">
          Não foi possível guardar. A foto continua aqui. Tente de novo.
        </p>
      ) : null}
    </div>
  );
}

type Props = { readonly noAparelho: FotoNoAparelho; readonly aoFicarSem: () => void };

export function FicarSemAFoto({ noAparelho, aoFicarSem }: Props) {
  const { foto, item } = noAparelho;
  if (item === null || !podeFicarSemAFoto(noAparelho)) return null;
  return <Escolha foto={foto} lancamentoId={item.lancamento.id} aoFicarSem={aoFicarSem} />;
}
