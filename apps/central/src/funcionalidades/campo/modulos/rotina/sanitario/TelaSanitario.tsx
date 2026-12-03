import { sanitarioDoMes } from '@central/dominio';
import { Syringe } from 'lucide-react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { mesPorExtenso } from '../compartilhado/mes.ts';
import { CartaoSanitario } from './CartaoSanitario.tsx';

export const prancheta = 'T-560' as const;

export function TelaSanitario() {
  const { campo, retiroId } = useFazendaNoCampo();
  const pastosDoRetiro = campo.foto.pastos.filter((pasto) => retiroId === null || pasto.retiroId === retiroId);
  const linhas = sanitarioDoMes(campo.foto, campo.hoje).filter(
    ({ lote }) => retiroId === null || lote.pastoId === null || pastosDoRetiro.some(({ id }) => id === lote.pastoId),
  );
  return (
    <TelaDoCampo titulo="Sanitário do mês" subtitulo={mesPorExtenso(campo.hoje)}>
      {linhas.length === 0 ? (
        <EstadoDoCampo icone={Syringe} titulo="Nada previsto neste mês">
          O calendário sanitário não tem aplicação pendente para os lotes deste retiro.
        </EstadoDoCampo>
      ) : (
        <ul aria-label="Aplicações do mês" className="flex flex-col gap-3">
          {linhas.map((linha) => (
            <CartaoSanitario
              key={`${linha.item.id}-${linha.lote.id}`}
              linha={linha}
              produto={campo.foto.insumos.find(({ id }) => id === linha.item.produtoId)?.nome ?? 'Produto'}
            />
          ))}
        </ul>
      )}
    </TelaDoCampo>
  );
}
