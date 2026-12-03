import { SearchX } from 'lucide-react';
import { useParams, useSearchParams } from 'react-router';
import { EstadoDoCampo } from '../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { chaveDaParada, ehAParada } from './apoio/caminhoDaParada.ts';
import { EstadoSemRetiro } from './apoio/EstadoSemRetiro.tsx';
import { useRotaDoRetiro } from './apoio/useRotaDoRetiro.ts';
import { FormularioDeDistribuicao } from './FormularioDeDistribuicao.tsx';

export const prancheta = 'T-511' as const;

export function TelaLancarDistribuicao() {
  const { cochoId = '' } = useParams();
  const [busca] = useSearchParams();
  const loteId = busca.get('lote');
  const { fazendaId } = useFazendaNoCampo();
  const rota = useRotaDoRetiro();
  const voltar = `/campo/${fazendaId}/distribuicao`;
  if (rota.tipo !== 'pronta') {
    return (
      <TelaDoCampo titulo="Lançar distribuição" voltarPara={voltar}>
        <EstadoSemRetiro motivo={rota.tipo} />
      </TelaDoCampo>
    );
  }
  const item = rota.itens.find(({ parada }) => ehAParada(parada, cochoId, loteId));
  if (item === undefined) {
    return (
      <TelaDoCampo titulo="Lançar distribuição" voltarPara={voltar}>
        <EstadoDoCampo icone={SearchX} titulo="Esse cocho não está na rota de hoje" tom="aviso">
          Ele não pertence ao retiro escolhido ou não tem lote ligado. Volte à lista de cochos.
        </EstadoDoCampo>
      </TelaDoCampo>
    );
  }
  return <FormularioDeDistribuicao key={chaveDaParada(item.parada)} parada={item.parada} />;
}
