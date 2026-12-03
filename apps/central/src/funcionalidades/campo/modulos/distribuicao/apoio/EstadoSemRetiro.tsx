import { MapPin, MapPinOff } from 'lucide-react';
import { useNavigate } from 'react-router';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';

export type MotivoSemRetiro = 'sem_retiro_no_perfil' | 'escolher_retiro';

export function EstadoSemRetiro({ motivo }: { readonly motivo: MotivoSemRetiro }) {
  const navegar = useNavigate();
  const { fazendaId } = useFazendaNoCampo();
  if (motivo === 'sem_retiro_no_perfil') {
    return (
      <EstadoDoCampo icone={MapPinOff} titulo="Você ainda não tem retiro" tom="aviso">
        Peça ao gerente para liberar um retiro para o seu usuário. Sem retiro não há cochos para lançar.
      </EstadoDoCampo>
    );
  }
  return (
    <EstadoDoCampo
      icone={MapPin}
      titulo="Escolha o retiro de hoje"
      acao={{
        rotulo: 'Escolher retiro',
        aoClicar: () => {
          void navegar(`/campo/${fazendaId}/distribuicao`);
        },
      }}
    >
      Os lançamentos de hoje vão para o retiro escolhido.
    </EstadoDoCampo>
  );
}
