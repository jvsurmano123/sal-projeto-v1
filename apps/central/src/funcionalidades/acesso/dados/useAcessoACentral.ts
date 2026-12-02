import type { FalhaDeConexao, SituacaoDoAcesso } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type LeituraDoAcesso =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'falhou'; readonly erro: FalhaDeConexao }
  | { readonly tipo: 'pronta'; readonly situacao: SituacaoDoAcesso };

export function useAcessoACentral() {
  const { verificarAcessoACentral, observarFimDaSessao } = useCasosDeUso();
  const [leitura, setLeitura] = useState<LeituraDoAcesso>({ tipo: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    void verificarAcessoACentral().then((resultado) => {
      if (!ativo) return;
      setLeitura(
        resultado.ok ? { tipo: 'pronta', situacao: resultado.valor } : { tipo: 'falhou', erro: resultado.erro },
      );
    });
    return () => {
      ativo = false;
    };
  }, [verificarAcessoACentral, tentativa]);

  useEffect(
    () =>
      observarFimDaSessao(() => {
        setLeitura({ tipo: 'pronta', situacao: { tipo: 'sessao_expirada' } });
      }),
    [observarFimDaSessao],
  );

  return {
    leitura,
    tentarDeNovo: () => {
      setLeitura({ tipo: 'carregando' });
      setTentativa((anterior) => anterior + 1);
    },
  };
}
