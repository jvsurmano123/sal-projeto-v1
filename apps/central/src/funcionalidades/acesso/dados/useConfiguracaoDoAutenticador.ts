import type { ConfiguracaoDoAutenticador, FalhaDeConexao } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type LeituraDaConfiguracao =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'falhou'; readonly erro: FalhaDeConexao }
  | { readonly tipo: 'pronta'; readonly configuracao: ConfiguracaoDoAutenticador };

export function useConfiguracaoDoAutenticador() {
  const { iniciarConfiguracaoDoSegundoFator } = useCasosDeUso();
  const [leitura, setLeitura] = useState<LeituraDaConfiguracao>({ tipo: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    void iniciarConfiguracaoDoSegundoFator().then((resultado) => {
      if (!ativo) return;
      setLeitura(
        resultado.ok ? { tipo: 'pronta', configuracao: resultado.valor } : { tipo: 'falhou', erro: resultado.erro },
      );
    });
    return () => {
      ativo = false;
    };
  }, [iniciarConfiguracaoDoSegundoFator, tentativa]);

  return {
    leitura,
    tentarDeNovo: () => {
      setLeitura({ tipo: 'carregando' });
      setTentativa((anterior) => anterior + 1);
    },
  };
}
