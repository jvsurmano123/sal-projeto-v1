import type { RastreadorDeErros } from '@central/aplicacao';
import { CHAVE_DA_SESSAO_ABERTA } from '../supabase/autenticadorSupabase';
import { criarRastreio } from './criarRastreio.ts';

export type AmbienteDeRastreio = {
  readonly dsn?: string;
  readonly ambiente: 'homologacao' | 'producao';
  readonly versao: string;
};

export function comporRastreio(ambiente: AmbienteDeRastreio | undefined, armazenamento: Storage): RastreadorDeErros {
  return criarRastreio({
    ...(ambiente?.dsn === undefined ? {} : { dsn: ambiente.dsn }),
    ambiente: ambiente?.ambiente ?? 'homologacao',
    versao: ambiente?.versao ?? 'local',
    lerUsuarioId: () => armazenamento.getItem(CHAVE_DA_SESSAO_ABERTA) ?? undefined,
  });
}
