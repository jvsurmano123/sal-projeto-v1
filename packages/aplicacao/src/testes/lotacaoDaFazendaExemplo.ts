import type { Fuso } from '@central/dominio';
import type { ConteudoDaLotacao } from '../pastagem/lotacaoConsultada.ts';
import type { LeitorDePadroes, LeitorDePastagem, LeitorDoCadastroDaPastagem } from '../pastagem/portas.ts';
import type { LeitorDeRebanho, LoteAtivo } from '../rebanho/portas.ts';
import {
  FAZENDA_EXEMPLO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
} from './fazendaExemplo.ts';
import {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarLeitorDeRebanhoEmMemoria,
  criarRepositorioDeDocumentosEmMemoria,
  type PastagemEmMemoria,
  type RepositorioDeDocumentosEmMemoria,
} from './lotacaoEmMemoria.ts';
import { criarLeitorDoCadastroDaPastagemEmMemoria } from './pastagemEmMemoria.ts';
import { CADASTRO_DA_FAZENDA_EXEMPLO } from './pastosDaFazendaExemplo.ts';

export type LotacaoEmMemoria = {
  readonly fuso: Fuso;
  readonly pastagem: LeitorDePastagem;
  readonly padroes: LeitorDePadroes;
  readonly rebanho: LeitorDeRebanho;
  readonly documentos: RepositorioDeDocumentosEmMemoria<ConteudoDaLotacao>;
  readonly cadastro: LeitorDoCadastroDaPastagem;
};

export type DadosDaLotacaoEmMemoria = {
  readonly pastagem?: PastagemEmMemoria;
  readonly lotes?: ReadonlyArray<LoteAtivo>;
};

function paraAExemplo<T>(ler: (fazendaId: string) => T): (fazendaId: string) => T {
  return () => ler(FAZENDA_EXEMPLO.id);
}

export function criarLotacaoDaFazendaExemploEmMemoria(cenario: DadosDaLotacaoEmMemoria = {}): LotacaoEmMemoria {
  const pastagem = criarLeitorDePastagemEmMemoria({
    [FAZENDA_EXEMPLO.id]: cenario.pastagem ?? PASTAGEM_DA_FAZENDA_EXEMPLO,
  });
  const rebanho = criarLeitorDeRebanhoEmMemoria({ [FAZENDA_EXEMPLO.id]: cenario.lotes ?? LOTES_DA_FAZENDA_EXEMPLO });
  const padroes = criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {});
  return {
    fuso: FAZENDA_EXEMPLO.fuso,
    pastagem: {
      lerPastos: paraAExemplo(pastagem.lerPastos),
      lerParametrosDosPastos: paraAExemplo(pastagem.lerParametrosDosPastos),
      lerVedacoes: paraAExemplo(pastagem.lerVedacoes),
    },
    padroes: { ...padroes, lerAjusteDaFazenda: paraAExemplo(padroes.lerAjusteDaFazenda) },
    rebanho: { lerLotesAtivos: paraAExemplo(rebanho.lerLotesAtivos) },
    documentos: criarRepositorioDeDocumentosEmMemoria<ConteudoDaLotacao>(),
    cadastro: criarLeitorDoCadastroDaPastagemEmMemoria(CADASTRO_DA_FAZENDA_EXEMPLO),
  };
}
