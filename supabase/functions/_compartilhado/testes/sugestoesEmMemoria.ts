import { criarGeradorDeIdEmMemoria, criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { AGORA_NO_CAMPO } from '@central/aplicacao/testes/lancamentosEmMemoria.ts';
import { criarSugestoesEmMemoria } from '@central/aplicacao/testes/sugestoesEmMemoria.ts';
import type { SugestaoParaDecidir } from '@central/aplicacao';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { ligarSugestoes } from '../sugestoes.ts';

export function montarSugestoesEmMemoria(
  usuario: Omit<UsuarioParaAutorizar, 'id'>,
  sugestoes: ReadonlyArray<SugestaoParaDecidir>,
) {
  const memoria = criarSugestoesEmMemoria(pacoteDoCampoDeTeste(), sugestoes);
  const servidor = ligarSugestoes((id) => Promise.resolve({ ...usuario, id }), {
    sugestoes: memoria.repositorio,
    lancamentos: { lerPacote: memoria.lerPacote },
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9300'),
  });
  return { memoria, servidor };
}
