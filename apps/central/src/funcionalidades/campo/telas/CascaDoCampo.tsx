import { DatabaseZap, LoaderCircle } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { Outlet, useParams } from 'react-router';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { ProvedorDaFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { ProvedorDasFotos } from '../dados/fotosNaoGuardadas.tsx';
import { ProvedorDosRascunhos } from '../dados/rascunhosDoCampo.tsx';
import { useCampoNoAparelho } from '../dados/useCampoNoAparelho.ts';
import { useSincronizacao } from '../dados/useSincronizacao.ts';
import { aplicarTemaGuardado } from '../dados/useTemaDoCampo.ts';
import { usePerfilDoCampo } from './PortaoDoCampo.tsx';

export const prancheta = 'S-04' as const;

const VisitaSemDados = lazy(() =>
  import('./semana/VisitaSemDados.tsx').then((modulo) => ({ default: modulo.VisitaSemDados })),
);

function TelasDaFazenda() {
  return (
    <ProvedorDasFotos>
      <ProvedorDosRascunhos>
        <Outlet />
      </ProvedorDosRascunhos>
    </ProvedorDasFotos>
  );
}

export function CascaDoCampo() {
  const { fazendaId = '' } = useParams();
  const perfil = usePerfilDoCampo();
  const leitura = useCampoNoAparelho(fazendaId);
  const pendentes =
    leitura.tipo === 'pronta'
      ? leitura.campo.fila.filter(
          ({ situacao, autorId }) => situacao === 'aguardando_envio' && autorId === perfil.usuarioId,
        ).length
      : 0;
  const { online, semSinalDesde, envio, sincronizar } = useSincronizacao(fazendaId, pendentes, perfil.usuario);
  useEffect(aplicarTemaGuardado, []);
  if (leitura.tipo === 'pronta') {
    return (
      <ProvedorDaFazendaNoCampo
        perfil={perfil}
        fazendaId={fazendaId}
        campo={leitura.campo}
        online={online}
        semSinalDesde={semSinalDesde}
        envio={envio}
        sincronizar={sincronizar}
      >
        <TelasDaFazenda />
      </ProvedorDaFazendaNoCampo>
    );
  }
  return (
    <main className="flex min-h-dvh flex-col gap-4 bg-background p-4 font-body text-foreground">
      {leitura.tipo === 'lendo' ? (
        <p role="status" className="flex items-center gap-2 text-base">
          <LoaderCircle aria-hidden="true" size={20} className="motion-safe:animate-spin" />
          Lendo o aparelho…
        </p>
      ) : (
        <EstadoDoCampo
          icone={DatabaseZap}
          titulo="O aparelho ainda não tem os dados da fazenda"
          acao={{
            rotulo: online ? 'Baixar dados de hoje' : 'Sem sinal: conecte para baixar',
            aoClicar: () => void sincronizar(),
            carregando: envio.tipo === 'enviando',
          }}
        >
          {envio.tipo === 'falhou'
            ? 'Não foi possível baixar agora. Tente de novo perto do Wi-Fi da sede.'
            : 'Baixe uma vez com internet. Depois você lança sem sinal.'}
        </EstadoDoCampo>
      )}
      {leitura.tipo === 'sem_dados' ? (
        <Suspense fallback={null}>
          <VisitaSemDados fazendaId={fazendaId} />
        </Suspense>
      ) : null}
    </main>
  );
}
