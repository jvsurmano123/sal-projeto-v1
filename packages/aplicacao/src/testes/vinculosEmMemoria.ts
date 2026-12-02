import { sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import type { FalhaDeConexao, LeitorDeVinculosNaFazenda } from '../autorizacao/portas.ts';
import { criarFalhaProgramada, responder } from './emMemoria.ts';

export type LeitorDeVinculosEmMemoria = LeitorDeVinculosNaFazenda & {
  readonly falharAoLer: (falha: FalhaDeConexao) => void;
};

export function criarLeitorDeVinculosEmMemoria(
  usuarios: Readonly<Record<string, UsuarioParaAutorizar>>,
): LeitorDeVinculosEmMemoria {
  const falhaProgramada = criarFalhaProgramada();
  return {
    lerUsuarioNaFazenda: (usuarioId) =>
      responder(falhaProgramada, () => usuarios[usuarioId] ?? { id: usuarioId, vinculos: [], equipeMaxima: [] }),
    falharAoLer: falhaProgramada.falharAoLer,
  };
}

export function criarVinculosDeConsultorResponsavelEmMemoria(): LeitorDeVinculosNaFazenda {
  return {
    lerUsuarioNaFazenda: (usuarioId, fazendaId) =>
      Promise.resolve(
        sucesso({
          id: usuarioId,
          vinculos: [{ papel: 'consultor_responsavel', fazendaId }],
          equipeMaxima: ['consultor'],
        }),
      ),
  };
}
