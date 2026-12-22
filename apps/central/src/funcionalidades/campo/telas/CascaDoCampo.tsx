import { autorizar } from '@central/dominio';
import { DatabaseZap, LoaderCircle, Tractor } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { Outlet, useNavigate, useParams } from 'react-router';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { ProvedorDaFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { ProvedorDasFotos } from '../dados/fotosNaoGuardadas.tsx';
import { ProvedorDosRascunhos } from '../dados/rascunhosDoCampo.tsx';
import { useCampoNoAparelho, type LeituraDoAparelho } from '../dados/useCampoNoAparelho.ts';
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

function pendentesDe(leitura: LeituraDoAparelho, usuarioId: string): number {
  if (leitura.tipo !== 'pronta') return 0;
  return leitura.campo.fila.filter(({ situacao, autorId }) => situacao === 'aguardando_envio' && autorId === usuarioId)
    .length;
}

function FazendaForaDaConta({ pendentes }: { readonly pendentes: number }) {
  const navegar = useNavigate();
  return (
    <main className="flex min-h-dvh flex-col gap-4 bg-background p-4 font-body text-foreground">
      <EstadoDoCampo
        icone={Tractor}
        titulo="Esta fazenda não está na sua conta"
        acao={{ rotulo: 'Ver minhas fazendas', aoClicar: () => void navegar('/campo') }}
      >
        {pendentes === 0
          ? 'Peça ao gerente para liberar o acesso.'
          : 'Peça ao gerente para liberar o acesso. O que você lançou continua guardado neste aparelho e sobe com internet.'}
      </EstadoDoCampo>
    </main>
  );
}

export function CascaDoCampo() {
  const { fazendaId = '' } = useParams();
  const perfil = usePerfilDoCampo();
  const leitura = useCampoNoAparelho(fazendaId);
  const pendentes = pendentesDe(leitura, perfil.usuarioId);
  const { online, semSinalDesde, envio, sincronizar } = useSincronizacao(fazendaId, pendentes, perfil.usuario);
  useEffect(aplicarTemaGuardado, []);
  const daConta = autorizar(perfil.usuario, { tipo: 'ver_a_fazenda' }, { id: fazendaId }).ok;
  if (leitura.tipo !== 'lendo' && !daConta) return <FazendaForaDaConta pendentes={pendentes} />;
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
