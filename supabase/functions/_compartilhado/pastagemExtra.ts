import {
  criarGuardarAreaIntegrada,
  criarGuardarVedacaoPlanejada,
  criarRegistrarChuva,
  type RepositorioDaPastagemExtra,
} from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './adaptadores/leitorDoUsuarioSupabase.ts';
import { criarRepositorioDaPastagemExtraSupabase } from './adaptadores/repositorioDaPastagemExtraSupabase.ts';

export type DependenciasDaPastagemExtra = {
  readonly gravacao: RepositorioDaPastagemExtra;
};

export type CasosDeUsoDaPastagemExtra = {
  readonly guardarAreaIntegrada: ReturnType<typeof criarGuardarAreaIntegrada>;
  readonly registrarChuva: ReturnType<typeof criarRegistrarChuva>;
  readonly guardarVedacaoPlanejada: ReturnType<typeof criarGuardarVedacaoPlanejada>;
};

export type ServidorDaPastagemExtra = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly casosDeUsoDoComando: (chave: string) => CasosDeUsoDaPastagemExtra;
};

export function ligarCasosDeUsoDaPastagemExtra(dependencias: DependenciasDaPastagemExtra): CasosDeUsoDaPastagemExtra {
  return {
    guardarAreaIntegrada: criarGuardarAreaIntegrada(dependencias),
    registrarChuva: criarRegistrarChuva(dependencias),
    guardarVedacaoPlanejada: criarGuardarVedacaoPlanejada(dependencias),
  };
}

export function comporPastagemExtra(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDaPastagemExtra {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    casosDeUsoDoComando: () =>
      ligarCasosDeUsoDaPastagemExtra({ gravacao: criarRepositorioDaPastagemExtraSupabase(cliente) }),
  };
}
