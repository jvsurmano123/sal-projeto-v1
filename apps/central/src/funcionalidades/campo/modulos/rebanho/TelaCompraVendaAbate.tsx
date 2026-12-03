import { ShieldOff } from 'lucide-react';
import { useNavigate } from 'react-router';
import { EstadoDoCampo } from '../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { useState } from 'react';
import type { AbaDoComercio } from './componentes/AbasDoComercio.tsx';
import { FormularioDeCompra } from './FormularioDeCompra.tsx';
import { FormularioDeSaida } from './FormularioDeSaida.tsx';
import { useDecisaoDaAcao } from './useDecisaoDaAcao.ts';

export const prancheta = 'T-545' as const;

export function TelaCompraVendaAbate() {
  const decisao = useDecisaoDaAcao('comprar_vender_ou_abater');
  const { fazendaId } = useFazendaNoCampo();
  const navegar = useNavigate();
  const [aba, setAba] = useState<AbaDoComercio>('venda');
  if (decisao === null) {
    return (
      <TelaDoCampo titulo="Compra, venda e abate" voltarPara={`/campo/${fazendaId}/rebanho`}>
        <EstadoDoCampo
          icone={ShieldOff}
          titulo="Sem permissão"
          acao={{
            rotulo: 'Voltar ao rebanho',
            aoClicar: () => {
              void navegar(`/campo/${fazendaId}/rebanho`);
            },
          }}
        >
          Seu perfil não lança compra, venda nem abate. Fale com o gerente da fazenda.
        </EstadoDoCampo>
      </TelaDoCampo>
    );
  }
  return aba === 'compra' ? (
    <FormularioDeCompra aoMudarAba={setAba} />
  ) : (
    <FormularioDeSaida key={aba} tipo={aba} aoMudarAba={setAba} />
  );
}
