import { ErroInterno, sucesso, type AjusteLocalDaFazenda, type Resultado } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { criarAbrirDocumentoDoPlanejamentoForrageiro } from '../planejamento/casos-de-uso/abrirDocumentoDoPlanejamentoForrageiro.ts';
import { criarConsultarPlanejamentoForrageiro } from '../planejamento/casos-de-uso/consultarPlanejamentoForrageiro.ts';
import { criarPublicarPlanejamentoForrageiro } from '../planejamento/casos-de-uso/publicarPlanejamentoForrageiro.ts';
import {
  criarSalvarRascunhoDoPlanejamentoForrageiro,
  type ComandoDeSalvarRascunhoDoPlanejamentoForrageiro,
} from '../planejamento/casos-de-uso/salvarRascunhoDoPlanejamentoForrageiro.ts';
import type { ConteudoDoPlanejamentoForrageiro } from '../planejamento/planejamentoForrageiroConsultado.ts';
import type { LoteAtivo } from '../rebanho/portas.ts';
import { criarRelogioEmMemoria } from './emMemoria.ts';
import {
  FAZENDA_EXEMPLO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
  idDoPasto,
  loteNoPasto,
} from './fazendaExemplo.ts';
import {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarRepositorioDeDocumentosDoAnoEmMemoria,
  type RepositorioDeDocumentosDoAnoEmMemoria,
  type PastagemEmMemoria,
} from './lotacaoEmMemoria.ts';

export const ANO_DO_PLANEJAMENTO = 2026;

export const SO_O_PASTO_01: PastagemEmMemoria = {
  pastos: PASTAGEM_DA_FAZENDA_EXEMPLO.pastos.filter(({ pastoId }) => pastoId === idDoPasto(1)),
  parametros: PASTAGEM_DA_FAZENDA_EXEMPLO.parametros.filter(({ pastoId }) => pastoId === idDoPasto(1)),
  vedacoes: [],
};

export const BOIS_DO_EXEMPLO_DA_SPEC: LoteAtivo = loteNoPasto({
  loteId: 'lote-bois-do-exemplo',
  pasto: 1,
  categoria: 'boi_terminacao',
  cabecas: 20,
  quilos: 450,
});

export type CenarioDoPlanejamentoForrageiro = {
  readonly pastagem?: PastagemEmMemoria;
  readonly lotes?: ReadonlyArray<LoteAtivo>;
  readonly ajusteDaFazenda?: AjusteLocalDaFazenda;
};

function salvarNaRevisaoAtual(
  planejamentos: RepositorioDeDocumentosDoAnoEmMemoria<ConteudoDoPlanejamentoForrageiro>,
  salvar: ReturnType<typeof criarSalvarRascunhoDoPlanejamentoForrageiro>,
) {
  return (comando: Omit<ComandoDeSalvarRascunhoDoPlanejamentoForrageiro, 'revisao'> & { readonly revisao?: number }) =>
    salvar({ ...comando, revisao: comando.revisao ?? planejamentos.revisao(comando.fazenda.id, comando.ano) });
}

export function montarCenarioDoPlanejamentoForrageiro(cenario: CenarioDoPlanejamentoForrageiro = {}) {
  const planejamentos = criarRepositorioDeDocumentosDoAnoEmMemoria<ConteudoDoPlanejamentoForrageiro>();
  let lotes = cenario.lotes ?? LOTES_DA_FAZENDA_EXEMPLO;
  const leitura = {
    pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: cenario.pastagem ?? PASTAGEM_DA_FAZENDA_EXEMPLO }),
    padroes: criarLeitorDePadroesEmMemoria(
      PADROES_VIGENTES,
      cenario.ajusteDaFazenda === undefined ? {} : { [FAZENDA_EXEMPLO.id]: cenario.ajusteDaFazenda },
    ),
    rebanho: { lerLotesAtivos: () => Promise.resolve(sucesso(lotes)) },
    planejamentos,
  };
  return {
    planejamentos,
    consultarPlanejamentoForrageiro: criarConsultarPlanejamentoForrageiro(leitura),
    abrirDocumentoDoPlanejamentoForrageiro: criarAbrirDocumentoDoPlanejamentoForrageiro({ planejamentos }),
    salvarRascunhoDoPlanejamentoForrageiro: salvarNaRevisaoAtual(
      planejamentos,
      criarSalvarRascunhoDoPlanejamentoForrageiro(leitura),
    ),
    publicarPlanejamentoForrageiro: criarPublicarPlanejamentoForrageiro({
      ...leitura,
      relogio: criarRelogioEmMemoria(instanteDeTeste('2026-02-10T15:00:00Z')),
    }),
    trocarLotes: (novos: ReadonlyArray<LoteAtivo>) => {
      lotes = novos;
    },
  };
}

export function valorDe<T, E>(resultado: Resultado<T, E>): T {
  if (!resultado.ok) {
    throw new ErroInterno(`O teste esperava sucesso: ${JSON.stringify(resultado.erro)}`);
  }
  return resultado.valor;
}
