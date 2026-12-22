import type { FatoDoCampo } from '@central/dominio';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { SEM_ESPACO_NO_APARELHO } from '../../../componentes/motivosDaRecusa.ts';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { mensagemDoErro } from './mensagensDeErro.ts';

export type SituacaoDoSalvar =
  | { readonly tipo: 'livre' }
  | { readonly tipo: 'salvando' }
  | { readonly tipo: 'salvo'; readonly texto: string }
  | { readonly tipo: 'erro'; readonly mensagem: string };

const ESPERA_DA_CONFIRMACAO_EM_MS = 1200;

export function useSalvarLancamento(voltarPara: string) {
  const { lancar } = useFazendaNoCampo();
  const navegar = useNavigate();
  const [situacao, setSituacao] = useState<SituacaoDoSalvar>({ tipo: 'livre' });

  useEffect(() => {
    if (situacao.tipo !== 'salvo') return undefined;
    const espera = setTimeout(() => {
      void navegar(voltarPara);
    }, ESPERA_DA_CONFIRMACAO_EM_MS);
    return () => {
      clearTimeout(espera);
    };
  }, [situacao, navegar, voltarPara]);

  const salvar = async (fato: FatoDoCampo | Promise<FatoDoCampo>, confirmacao: string) => {
    setSituacao({ tipo: 'salvando' });
    const resultado = await lancar(await fato).catch(() => null);
    if (resultado === null) {
      setSituacao({ tipo: 'erro', mensagem: SEM_ESPACO_NO_APARELHO });
      return;
    }
    setSituacao(
      resultado.ok
        ? { tipo: 'salvo', texto: confirmacao }
        : { tipo: 'erro', mensagem: mensagemDoErro(resultado.erro.codigo) },
    );
  };
  const limparErro = useCallback(() => {
    setSituacao((atual) => (atual.tipo === 'erro' ? { tipo: 'livre' } : atual));
  }, []);
  return { situacao, salvar, limparErro };
}
