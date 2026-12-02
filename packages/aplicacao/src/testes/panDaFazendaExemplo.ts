import { diasDeTeste, mesDoAnoDeTeste } from '@central/dominio/testes';
import { EXEMPLO_DA_SPEC, FUSO, nutricaoDoExemplo, rebanhoDoExemplo } from './cenarioDoPan.ts';
import { criarLeitorDePadroesVigentesEmMemoria, criarRepositorioDoPanEmMemoria } from './emMemoria.ts';

const NOVEMBRO = 11;
const DIAS_DE_SAFRA = 150;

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
