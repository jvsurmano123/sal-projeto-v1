import type {
  CategoriaRevisada,
  Gravacao,
  ParametrosDoPastoAjustados,
  RepositorioDeCadastroDoNucleo,
  VedacaoDoPasto,
} from '@central/aplicacao';
import {
  criarCadastroDoNucleoEmMemoria,
  criarLeitorDoPadraoDoPastoEmMemoria,
} from '@central/aplicacao/testes/cadastroDoNucleoEmMemoria.ts';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { falha, sucesso } from '@central/dominio';
import {
  fracaoDeTeste,
  hectaresDeTeste,
  instanteDeTeste,
  parametrosDaForrageiraDeTeste,
  parametrosDeManejoDeTeste,
} from '@central/dominio/testes';
import { ligarCasosDeUsoDoCadastroDoNucleo, type ServidorDoCadastroDoNucleo } from '../cadastroDoNucleo.ts';
import { AGORA, FAZENDA_DA_CARTEIRA, type PerfilDeTeste } from './padroesEmMemoria.ts';

export const PASTO_DA_FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
export const LOTE_IMPORTADO = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
export const LOTE_DE_GARROTES = '0190f3a2-7c4e-7a10-9b1d-0000000000c2';
export const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a1';
export const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a2';
export const BRAQUIARAO = 'braquiarao';
export const AREA_FORMADA_EM_HA = 100;

export const CONSULTOR_SEM_VINCULO: PerfilDeTeste = { vinculos: [], equipeMaxima: ['consultor'] };

const MANEJO_DA_FAZENDA = parametrosDeManejoDeTeste({
  ofertaDeForragemNasAguas: 0.05,
  ofertaDeForragemNaSeca: 0.05,
  consumoDoPesoVivo: 0.025,
  faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
  mesDeInicioDasAguas: 11,
  materiaSecaDaSilagem: 0.33,
  toneladasDeSilagemPorHectare: 40,
});

const BRAQUIARAO_DO_PADRAO = parametrosDaForrageiraDeTeste({
  producaoPotencial: 11000,
  diferimento: 6500,
  densidadeEmKgMsPorCm: 90,
  diasDeSafra: 150,
  alturas: { entradaEmCm: 45, saidaEmCm: 25 },
});

type GravadosPelaChave = {
  readonly parametros: Map<string, ParametrosDoPastoAjustados>;
  readonly vedacoes: Map<string, VedacaoDoPasto>;
  readonly correcoes: Map<string, CategoriaRevisada>;
};

function umaVezPorChave<Registro, Recusa>(
  chave: string,
  gravados: Map<string, Registro>,
  guardar: (registro: Registro) => Gravacao<Registro, Recusa>,
) {
  return async (registro: Registro): Gravacao<Registro, Recusa> => {
    const anterior = gravados.get(chave);
    if (anterior !== undefined && JSON.stringify(anterior) !== JSON.stringify(registro)) {
      return falha({ codigo: 'chave_reutilizada' as const });
    }
    if (anterior !== undefined) return sucesso(anterior);
    const guardado = await guardar(registro);
    if (guardado.ok) gravados.set(chave, guardado.valor);
    return guardado;
  };
}

function idempotentePelaChave(
  cadastro: RepositorioDeCadastroDoNucleo,
  chave: string,
  gravados: GravadosPelaChave,
): RepositorioDeCadastroDoNucleo {
  return {
    lerPasto: cadastro.lerPasto,
    lerLoteParaRevisar: cadastro.lerLoteParaRevisar,
    guardarParametrosDoPasto: umaVezPorChave(chave, gravados.parametros, cadastro.guardarParametrosDoPasto),
    guardarVedacao: umaVezPorChave(chave, gravados.vedacoes, cadastro.guardarVedacao),
    guardarCategoriaRevisada: umaVezPorChave(chave, gravados.correcoes, cadastro.guardarCategoriaRevisada),
  };
}

function criarCadastroDaFazenda() {
  return criarCadastroDoNucleoEmMemoria({
    fazendaId: FAZENDA_DA_CARTEIRA,
    pastos: [
      {
        id: PASTO_DA_FAZENDA,
        areaFormada: hectaresDeTeste(AREA_FORMADA_EM_HA),
        fracaoDeProducaoEfetiva: fracaoDeTeste(1),
      },
    ],
    lotes: [
      { id: LOTE_IMPORTADO, categoria: 'a_revisar', revisaoDaImportacao: 'pendente' },
      { id: LOTE_DE_GARROTES, categoria: 'garrote', revisaoDaImportacao: 'sem_revisao' },
    ],
  });
}

export function montarServidorDoCadastroEmMemoria(perfil: PerfilDeTeste) {
  const cadastro = criarCadastroDaFazenda();
  const padroes = criarLeitorDoPadraoDoPastoEmMemoria({
    fazendaId: FAZENDA_DA_CARTEIRA,
    manejoDaFazenda: MANEJO_DA_FAZENDA,
    forrageiras: { [BRAQUIARAO]: BRAQUIARAO_DO_PADRAO },
  });
  const relogio = criarRelogioEmMemoria(instanteDeTeste(AGORA));
  const gravados: GravadosPelaChave = { parametros: new Map(), vedacoes: new Map(), correcoes: new Map() };
  const servidor: ServidorDoCadastroDoNucleo = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    casosDeUsoDoComando: (chave) =>
      ligarCasosDeUsoDoCadastroDoNucleo({
        cadastro: idempotentePelaChave(cadastro, chave, gravados),
        padroes,
        relogio,
      }),
    lerCorrecaoPelaChave: (chave) => Promise.resolve(sucesso(gravados.correcoes.get(chave) ?? null)),
  };
  return { cadastro, servidor };
}
