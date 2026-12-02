import type {
  ForrageiraInformada,
  PadraoDeManejoInformado,
  TabelaDeForrageirasInformada,
  UsuarioParaAutorizar,
} from '@central/dominio';
import { fusoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { criarAjustarPadraoDaFazenda } from '../padroes/casos-de-uso/ajustarPadraoDaFazenda.ts';
import { criarConsultarPadraoDeManejoDaFazenda } from '../padroes/casos-de-uso/consultarPadraoDeManejoDaFazenda.ts';
import { criarEditarForrageiras } from '../padroes/casos-de-uso/editarForrageiras.ts';
import { criarEditarPadraoDeManejo } from '../padroes/casos-de-uso/editarPadraoDeManejo.ts';
import { criarPublicarForrageiras } from '../padroes/casos-de-uso/publicarForrageiras.ts';
import { criarPublicarPadrao } from '../padroes/casos-de-uso/publicarPadrao.ts';
import { criarRelogioEmMemoria } from './emMemoria.ts';
import {
  criarRepositorioDasForrageirasEmMemoria,
  criarRepositorioDeAjustesDaFazendaEmMemoria,
  criarRepositorioDoPadraoDeManejoEmMemoria,
} from './padroesEmMemoria.ts';

export const FAZENDA_DA_CARTEIRA = 'fazenda-pantanal';
export const FAZENDA_DE_OUTRA_CARTEIRA = 'fazenda-cerrado';
export const FUSO_DA_MAXIMA = fusoDeTeste('America/Cuiaba');
export const AGORA = '2027-01-10T12:00:00-04:00';

export const DIRETORIA_TECNICA: UsuarioParaAutorizar = {
  id: 'diretora-tecnica',
  vinculos: [],
  equipeMaxima: ['diretoria_tecnica'],
};

export const GESTOR: UsuarioParaAutorizar = { id: 'gestor', vinculos: [], equipeMaxima: ['gestor'] };

export const CONSULTOR: UsuarioParaAutorizar = {
  id: 'consultor',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA_DA_CARTEIRA }],
  equipeMaxima: ['consultor'],
};

export const CONSULTOR_SECUNDARIO: UsuarioParaAutorizar = {
  id: 'consultor-secundario',
  vinculos: [{ papel: 'consultor_secundario', fazendaId: FAZENDA_DA_CARTEIRA }],
  equipeMaxima: ['consultor'],
};

const GANHO_DO_MES_NA_SPEC_0005 = {
  janeiro: 0.16,
  fevereiro: 0.18,
  marco: 0.15,
  abril: 0.09,
  maio: 0.06,
  junho: 0.05,
  julho: 0.02,
  agosto: 0.01,
  setembro: 0,
  outubro: 0.04,
  novembro: 0.09,
  dezembro: 0.15,
} as const;

export const PADRAO_DO_NUCLEO: PadraoDeManejoInformado = {
  parametros: {
    ofertaDeForragemNasAguas: 0.05,
    ofertaDeForragemNaSeca: 0.05,
    consumoDoPesoVivo: 0.025,
    faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
    mesDeInicioDasAguas: 11,
    materiaSecaDaSilagem: 0.33,
    toneladasDeSilagemPorHectare: 40,
  },
  tamanhoMaximoDeLote: { bezerros: 240, garrotes: 120, engorda: 80, bezerras: 360, novilhas_vacas: 180 },
  curvasDeGanho: [
    {
      grupo: 'Repasse',
      curva: {
        ganhoAnualPorCabeca: 6,
        pesoDeSaidaEmQuilos: 525,
        distribuicaoMensal: Object.values(GANHO_DO_MES_NA_SPEC_0005),
      },
    },
  ],
};

export function padraoComConsumo(consumoDoPesoVivo: number): PadraoDeManejoInformado {
  return { ...PADRAO_DO_NUCLEO, parametros: { ...PADRAO_DO_NUCLEO.parametros, consumoDoPesoVivo } };
}

export const BRAQUIARAO: ForrageiraInformada = {
  codigo: 'braquiarao',
  nome: 'Braquiarão',
  sigla: 'Bra',
  parametros: {
    producaoPotencial: 11_000,
    diferimento: 6_500,
    densidadeEmKgMsPorCm: 90,
    diasDeSafra: 150,
    alturas: { entradaEmCm: 45, saidaEmCm: 25 },
  },
};

export const ANGOLA: ForrageiraInformada = {
  codigo: 'angola',
  nome: 'Angola',
  sigla: 'Ang',
  parametros: { ...BRAQUIARAO.parametros, producaoPotencial: 9_000, diferimento: 3_000, alturas: 'sem_altura' },
};

export const TABELA_DO_NUCLEO: TabelaDeForrageirasInformada = { forrageiras: [BRAQUIARAO, ANGOLA] };

export function tabelaComBraquiarao(
  parametros: Partial<ForrageiraInformada['parametros']>,
): TabelaDeForrageirasInformada {
  return { forrageiras: [{ ...BRAQUIARAO, parametros: { ...BRAQUIARAO.parametros, ...parametros } }, ANGOLA] };
}

export const PUBLICACAO = { usuario: DIRETORIA_TECNICA, fuso: FUSO_DA_MAXIMA } as const;

export function montarCenarioDosPadroes() {
  const padroes = criarRepositorioDoPadraoDeManejoEmMemoria();
  const ajustes = criarRepositorioDeAjustesDaFazendaEmMemoria();
  const forrageiras = criarRepositorioDasForrageirasEmMemoria();
  const relogio = criarRelogioEmMemoria(instanteDeTeste(AGORA));
  return {
    padroes,
    ajustes,
    forrageiras,
    editarForrageiras: criarEditarForrageiras({ forrageiras }),
    publicarForrageiras: criarPublicarForrageiras({ forrageiras, relogio }),
    editarPadraoDeManejo: criarEditarPadraoDeManejo({ padroes }),
    publicarPadrao: criarPublicarPadrao({ padroes, relogio }),
    ajustarPadraoDaFazenda: criarAjustarPadraoDaFazenda({ padroes, ajustes, relogio }),
    consultarPadraoDeManejoDaFazenda: criarConsultarPadraoDeManejoDaFazenda({ padroes, ajustes }),
  };
}

export type CenarioDosPadroes = ReturnType<typeof montarCenarioDosPadroes>;

export async function publicarPadraoDoNucleo(cenario: CenarioDosPadroes): Promise<void> {
  await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: PADRAO_DO_NUCLEO });
  await cenario.publicarPadrao(PUBLICACAO);
}

export async function publicarForrageirasDoNucleo(cenario: CenarioDosPadroes): Promise<void> {
  await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: TABELA_DO_NUCLEO });
  await cenario.publicarForrageiras(PUBLICACAO);
}
