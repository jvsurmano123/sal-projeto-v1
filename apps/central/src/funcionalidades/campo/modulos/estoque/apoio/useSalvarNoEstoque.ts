import type { FatoDoCampo, PayloadsDoCampo } from '@central/dominio';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { SEM_ESPACO_NO_APARELHO } from '../../../componentes/motivosDaRecusa.ts';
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
  { readonly ok: true; readonly destino: DestinoDoLancamento } | { readonly ok: false; readonly mensagem: string };

type AjusteGuardado = { readonly conteudo: string; readonly destino: DestinoDoLancamento };

type Envio = { readonly lancar: Lancar; readonly guardados: Map<string, AjusteGuardado> };

const ESPERA_DA_CONFIRMACAO_EM_MS = 1200;

function conteudoDoAjuste({ quilosContados, motivo }: PayloadsDoCampo['estoque_ajuste']): string {
  return JSON.stringify([quilosContados, motivo]);
}

function destinoJaGuardado({ guardados }: Envio, fato: FatoDoCampo): DestinoDoLancamento | null {
  if (fato.tipo !== 'estoque_ajuste') return null;
  const guardado = guardados.get(fato.payload.insumoId);
  return guardado?.conteudo === conteudoDoAjuste(fato.payload) ? guardado.destino : null;
}

async function lancarUm(envio: Envio, fato: FatoDoCampo): Promise<Desfecho> {
  const jaGuardado = destinoJaGuardado(envio, fato);
  if (jaGuardado !== null) return { ok: true, destino: jaGuardado };
  const resultado = await envio.lancar(fato).catch(() => null);
  if (resultado === null) return { ok: false, mensagem: SEM_ESPACO_NO_APARELHO };
  if (!resultado.ok) return { ok: false, mensagem: mensagemDoErro(resultado.erro.codigo) };
  const destino = resultado.valor.decisao === 'pode_com_aprovacao' ? 'com_aprovacao' : 'direto';
  if (fato.tipo === 'estoque_ajuste')
    envio.guardados.set(fato.payload.insumoId, { conteudo: conteudoDoAjuste(fato.payload), destino });
  return { ok: true, destino };
}

async function lancarEmOrdem(
  envio: Envio,
  fatos: ReadonlyArray<FatoDoCampo>,
  destino: DestinoDoLancamento = 'direto',
): Promise<Desfecho> {
  const [fato, ...resto] = fatos;
  if (fato === undefined) return { ok: true, destino };
  const desfecho = await lancarUm(envio, fato);
  if (!desfecho.ok) return desfecho;
  return lancarEmOrdem(envio, resto, desfecho.destino === 'com_aprovacao' ? 'com_aprovacao' : destino);
}

export function useSalvarNoEstoque() {
  const { lancar, fazendaId } = useFazendaNoCampo();
  const navegar = useNavigate();
  const [situacao, setSituacao] = useState<SituacaoDoSalvar>({ tipo: 'livre' });
  const guardados = useRef(new Map<string, AjusteGuardado>());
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
    const desfecho = await lancarEmOrdem({ lancar, guardados: guardados.current }, fatos);
    setSituacao(
      desfecho.ok ? { tipo: 'salvo', texto: texto(desfecho.destino) } : { tipo: 'erro', mensagem: desfecho.mensagem },
    );
  };
  return { situacao, salvar };
}
