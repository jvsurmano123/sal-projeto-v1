import type { CodigosDeReserva, ErroDaSegundaConfirmacao } from '@central/aplicacao';
import type { Resultado } from '@central/dominio';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type EnvioDoCodigo =
  | { readonly tipo: 'pronto' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'recusado'; readonly erro: ErroDaSegundaConfirmacao };

export type AparelhoNaConfirmacao = 'confiar_por_30_dias' | 'so_desta_vez';

type Chamada<T> = (errosAnteriores: number) => Promise<Resultado<T, ErroDaSegundaConfirmacao>>;

export function useSegundaConfirmacao(aoPedirNovoLogin: () => void) {
  const casos = useCasosDeUso();
  const [errosSeguidos, setErrosSeguidos] = useState(0);
  const [envio, setEnvio] = useState<EnvioDoCodigo>({ tipo: 'pronto' });

  async function enviar<T>(chamada: Chamada<T>, aoAceitar: (valor: T) => void) {
    setEnvio({ tipo: 'enviando' });
    const resultado = await chamada(errosSeguidos);
    if (resultado.ok) {
      setErrosSeguidos(0);
      setEnvio({ tipo: 'pronto' });
      aoAceitar(resultado.valor);
      return;
    }
    if (resultado.erro.codigo === 'novo_login') {
      aoPedirNovoLogin();
      return;
    }
    if (resultado.erro.codigo === 'codigo_errado') setErrosSeguidos(resultado.erro.errosSeguidos);
    setEnvio({ tipo: 'recusado', erro: resultado.erro });
  }

  return {
    envio,
    limparAviso: () => {
      setEnvio({ tipo: 'pronto' });
    },
    confirmarCodigo: (codigo: string, aparelho: AparelhoNaConfirmacao, aoAceitar: () => void) => {
      void enviar(
        (errosAnteriores) =>
          casos.confirmarSegundoFator({
            codigo,
            confiarNoAparelho: aparelho === 'confiar_por_30_dias',
            errosAnteriores,
          }),
        aoAceitar,
      );
    },
    usarCodigoDeReserva: (codigo: string, aoAceitar: () => void) => {
      void enviar((errosAnteriores) => casos.usarCodigoDeReserva({ codigo, errosAnteriores }), aoAceitar);
    },
    confirmarConfiguracao: (fatorId: string, codigo: string, aoAceitar: (codigos: CodigosDeReserva) => void) => {
      void enviar(
        (errosAnteriores) => casos.confirmarConfiguracaoDoSegundoFator({ fatorId, codigo, errosAnteriores }),
        aoAceitar,
      );
    },
  };
}
