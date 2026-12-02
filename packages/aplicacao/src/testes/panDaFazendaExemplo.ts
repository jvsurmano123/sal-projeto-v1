import { sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import { diasDeTeste, mesDoAnoDeTeste } from '@central/dominio/testes';
import type { FalhaDeConexao, LeitorDeVinculosNaFazenda } from '../autorizacao/portas.ts';
import { EXEMPLO_DA_SPEC, FUSO, nutricaoDoExemplo, rebanhoDoExemplo } from './cenarioDoPan.ts';
import {
  criarFalhaProgramada,
  criarLeitorDePadroesVigentesEmMemoria,
  criarRepositorioDoPanEmMemoria,
  responder,
} from './emMemoria.ts';

const NOVEMBRO = 11;
const DIAS_DE_SAFRA = 150;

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

export function criarPanDaFazendaExemploEmMemoria() {
  return {
    fuso: FUSO,
    inicioDasEpocas: { mesDeInicioDasAguas: mesDoAnoDeTeste(NOVEMBRO), diasDeSafra: diasDeTeste(DIAS_DE_SAFRA) },
    pans: criarRepositorioDoPanEmMemoria(),
    nutricao: nutricaoDoExemplo(),
    rebanho: rebanhoDoExemplo(),
    padroes: criarLeitorDePadroesVigentesEmMemoria({
      categorias: EXEMPLO_DA_SPEC.versaoDasCategorias,
      forrageiras: 1,
      parametros_manejo: 1,
    }),
  };
}

export type PanDaFazendaExemploEmMemoria = ReturnType<typeof criarPanDaFazendaExemploEmMemoria>;
