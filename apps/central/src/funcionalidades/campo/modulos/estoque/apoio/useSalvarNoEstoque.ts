import type { FatoDoCampo } from '@central/dominio';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { mensagemDoErro } from './mensagensDeErro.ts';

export type SituacaoDoSalvar =
  | { readonly tipo: 'livre' }
  | { readonly tipo: 'salvando' }
  | { readonly tipo: 'salvo'; readonly texto: string }
  | { readonly tipo: 'erro'; readonly mensagem: string };

type Lancar = ReturnType<typeof useFazendaNoCampo>['lancar'];

export type DestinoDoLancamento = 'direto' | 'com_aprovacao';

type Desfecho =
  { readonly ok: true; readonly destino: DestinoDoLancamento } | { readonly ok: false; readonly codigo: string };

const ESPERA_DA_CONFIRMACAO_EM_MS = 1200;

async function lancarEmOrdem(
  lancar: Lancar,
  fatos: ReadonlyArray<FatoDoCampo>,
  destino: DestinoDoLancamento = 'direto',
): Promise<Desfecho> {
  const [fato, ...resto] = fatos;
  if (fato === undefined) return { ok: true, destino };
  const resultado = await lancar(fato);
  if (!resultado.ok) return { ok: false, codigo: resultado.erro.codigo };
  return lancarEmOrdem(lancar, resto, resultado.valor.decisao === 'pode_com_aprovacao' ? 'com_aprovacao' : destino);
}

export function useSalvarNoEstoque() {
  const { lancar, fazendaId } = useFazendaNoCampo();
  const navegar = useNavigate();
  const [situacao, setSituacao] = useState<SituacaoDoSalvar>({ tipo: 'livre' });
  const base = `/campo/${fazendaId}`;

  useEffect(() => {
    if (situacao.tipo !== 'salvo') return undefined;
    const espera = setTimeout(() => {
      void navegar(base);
    }, ESPERA_DA_CONFIRMACAO_EM_MS);
    return () => {
      clearTimeout(espera);
    };
  }, [situacao, navegar, base]);

  const salvar = async (fatos: ReadonlyArray<FatoDoCampo>, texto: (destino: DestinoDoLancamento) => string) => {
    setSituacao({ tipo: 'salvando' });
    const desfecho = await lancarEmOrdem(lancar, fatos);
    setSituacao(
      desfecho.ok
        ? { tipo: 'salvo', texto: texto(desfecho.destino) }
        : { tipo: 'erro', mensagem: mensagemDoErro(desfecho.codigo) },
    );
  };
  return { situacao, salvar };
}
