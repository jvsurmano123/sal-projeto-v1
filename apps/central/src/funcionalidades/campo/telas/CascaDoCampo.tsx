import { modulosDoCampo } from '@central/dominio';
import { DatabaseZap, LoaderCircle } from 'lucide-react';
import { useEffect } from 'react';
import { Outlet, useNavigate, useParams } from 'react-router';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { ProvedorDaFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCampoNoAparelho } from '../dados/useCampoNoAparelho.ts';
import { useSincronizacao } from '../dados/useSincronizacao.ts';
import { aplicarTemaGuardado } from '../dados/useTemaDoCampo.ts';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { usePerfilDoCampo } from './PortaoDoCampo.tsx';
import { fusoDoCelular } from './semana/dadosDaSemana.ts';

export const prancheta = 'S-04' as const;

function VisitaSemDados({ fazendaId }: { readonly fazendaId: string }) {
  const navegar = useNavigate();
  const perfil = usePerfilDoCampo();
  const { prepararVisitaSemDados } = useCasosDoCampo();
  if (!modulosDoCampo(perfil.usuario, fazendaId, []).includes('visita')) return null;
  const nome = perfil.fazendas.find(({ id }) => id === fazendaId)?.nome ?? 'Fazenda';
  return (
    <button
      type="button"
      onClick={() => {
        void prepararVisitaSemDados({ fazendaId, nome, fuso: fusoDoCelular() }).then(() =>
          navegar(`/campo/${fazendaId}/visita`),
        );
      }}
      className="flex min-h-14 items-center justify-center border-2 border-foreground bg-card px-4 text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary"
    >
      Abrir visita mesmo assim
    </button>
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
        <Outlet />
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
            rotulo: online ? 'Preparar para o campo' : 'Sem sinal: conecte para preparar',
            aoClicar: () => void sincronizar(),
            carregando: envio.tipo === 'enviando',
          }}
        >
          {envio.tipo === 'falhou'
            ? 'Não foi possível baixar agora. Tente de novo perto do Wi-Fi da sede.'
            : 'Baixe uma vez com internet. Depois você lança sem sinal.'}
        </EstadoDoCampo>
      )}
      {leitura.tipo === 'sem_dados' ? <VisitaSemDados fazendaId={fazendaId} /> : null}
    </main>
  );
}
