import { modulosDoCampo } from '@central/dominio';
import { useNavigate } from 'react-router';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { usePerfilDoCampo } from '../PortaoDoCampo.tsx';
import { fusoDoCelular } from './dadosDaSemana.ts';

export function VisitaSemDados({ fazendaId }: { readonly fazendaId: string }) {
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
