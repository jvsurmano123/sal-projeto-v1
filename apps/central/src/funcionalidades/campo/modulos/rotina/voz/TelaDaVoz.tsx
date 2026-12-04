import { MicOff } from 'lucide-react';
import { useNavigate } from 'react-router';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';

export const prancheta = 'T-590' as const;

export function TelaDaVoz() {
  const { fazendaId } = useFazendaNoCampo();
  const navegar = useNavigate();
  return (
    <TelaDoCampo titulo="Lançar falando" subtitulo="Provedor de voz">
      <EstadoDoCampo
        icone={MicOff}
        titulo="Indisponível: falta configurar o provedor de voz"
        acao={{
          rotulo: 'Preencher à mão',
          aoClicar: () => {
            void navegar(`/campo/${fazendaId}`);
          },
        }}
      >
        Sem o provedor configurado, o app não grava áudio nem inventa transcrição. Use o formulário normal.
      </EstadoDoCampo>
    </TelaDoCampo>
  );
}
