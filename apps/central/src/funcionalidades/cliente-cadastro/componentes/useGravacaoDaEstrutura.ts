import type { FalhaDoPedidoDeGestao } from '@central/aplicacao';
import type { Resultado } from '@central/dominio';
import { useState } from 'react';
import { textoDaFalha, type SituacaoDoEnvio } from '../../comum';

export function useGravacaoDaEstrutura(aoGravar: () => void) {
  const [situacao, setSituacao] = useState<SituacaoDoEnvio>({ tipo: 'parado' });

  const enviar = (acao: () => Promise<Resultado<null, FalhaDoPedidoDeGestao>>) => {
    setSituacao({ tipo: 'enviando' });
    void acao().then((resultado) => {
      if (!resultado.ok) {
        setSituacao({ tipo: 'falhou', texto: textoDaFalha(resultado.erro) });
        return;
      }
      setSituacao({ tipo: 'gravado' });
      aoGravar();
    });
  };

  return { situacao, enviar };
}

export type EnviarDaEstrutura = ReturnType<typeof useGravacaoDaEstrutura>['enviar'];
