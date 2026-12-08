import { criarGeradorDeIdEmMemoria, criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { AGORA_NO_CAMPO, criarLancamentosEmMemoria } from '@central/aplicacao/testes/lancamentosEmMemoria.ts';
import type { ExcecoesDoUsuario, PerfilDaFazenda } from '@central/dominio';
import { IDS_DO_CAMPO, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { ligarLancamentosDoCampo } from '../lancamentosDoCampo.ts';

export function montarServidorDoCampoEmMemoria(
  perfilInicial: PerfilDaFazenda,
  excecoesIniciais: ExcecoesDoUsuario = {},
) {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  let perfil = perfilInicial;
  const servidor = ligarLancamentosDoCampo(
    (usuarioId) =>
      Promise.resolve({
        ...usuarioDoCampo(perfil, [IDS_DO_CAMPO.retiroNorte], excecoesIniciais),
        id: usuarioId,
      }),
    {
      lancamentos,
      relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
      ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
    },
  );
  return {
    lancamentos,
    servidor,
    trocarPerfil: (novo: PerfilDaFazenda) => {
      perfil = novo;
    },
  };
}
