import { areaJaFeitaDoTrato } from '@central/dominio';
import { Tractor } from 'lucide-react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { mesPorExtenso } from '../compartilhado/mes.ts';
import { CartaoDeTrato } from './CartaoDeTrato.tsx';

export const prancheta = 'T-570' as const;

const DIGITOS_DO_MES = 2;

export function TelaTratos() {
  const { campo, retiroId } = useFazendaNoCampo();
  const mesAtual = campo.hoje.slice(0, 'AAAA-MM'.length);
  const doRetiro = (pastoId: string) =>
    retiroId === null || campo.foto.pastos.some(({ id, retiroId: dono }) => id === pastoId && dono === retiroId);
  const tratos = campo.foto.tratos.filter((trato) => {
    const mes = `${String(trato.ano)}-${String(trato.mes).padStart(DIGITOS_DO_MES, '0')}`;
    const pendente = areaJaFeitaDoTrato(campo.foto, trato) < trato.areaHa;
    return doRetiro(trato.pastoId) && (mes === mesAtual || (mes < mesAtual && pendente));
  });
  return (
    <TelaDoCampo titulo="Tratos" subtitulo={mesPorExtenso(campo.hoje)}>
      {tratos.length === 0 ? (
        <EstadoDoCampo icone={Tractor} titulo="Nenhum trato no plano deste mês">
          Quando o plano de tratos tiver operação para o mês, ela aparece aqui.
        </EstadoDoCampo>
      ) : (
        <ul aria-label="Operações do plano" className="flex flex-col gap-3">
          {tratos.map((trato) => (
            <CartaoDeTrato key={`${trato.operacaoId}-${trato.pastoId}`} pacote={campo.foto} trato={trato} />
          ))}
        </ul>
      )}
    </TelaDoCampo>
  );
}
