import {
  criarDocumentoVersionado,
  ErroInterno,
  publicarPadraoDeManejo,
  sucesso,
  type DocumentoDoPadraoDeManejo,
  type Fuso,
} from '@central/dominio';
import { diaDeTeste } from '@central/dominio/testes';
import type { RepositorioDoPadraoDeManejo } from '../padroes/portas.ts';
import type { LeitorDePadroes, LeitorDePastagem } from '../pastagem/portas.ts';
import type { ConteudoDoPlanejamentoForrageiro } from '../planejamento/planejamentoForrageiroConsultado.ts';
import type { LeitorDeRebanho } from '../rebanho/portas.ts';
import { FAZENDA_EXEMPLO, PADROES_VIGENTES } from './fazendaExemplo.ts';
import { criarLotacaoDaFazendaExemploEmMemoria, type DadosDaLotacaoEmMemoria } from './lotacaoDaFazendaExemplo.ts';
import {
  criarRepositorioDeDocumentosDoAnoEmMemoria,
  type RepositorioDeDocumentosDoAnoEmMemoria,
} from './lotacaoEmMemoria.ts';
import {
  criarRepositorioDeAjustesDaFazendaEmMemoria,
  type RepositorioDeAjustesDaFazendaEmMemoria,
} from './padroesEmMemoria.ts';

export type PlanejamentoEmMemoria = {
  readonly fuso: Fuso;
  readonly pastagem: LeitorDePastagem;
  readonly padroes: LeitorDePadroes;
  readonly rebanho: LeitorDeRebanho;
  readonly planejamentos: RepositorioDeDocumentosDoAnoEmMemoria<ConteudoDoPlanejamentoForrageiro>;
  readonly padraoDeManejo: RepositorioDoPadraoDeManejo;
  readonly ajustes: RepositorioDeAjustesDaFazendaEmMemoria;
};

function padraoDeManejoPublicado(): DocumentoDoPadraoDeManejo {
  const { manejo, tamanhoMaximoDeLote, curvasDeGanho } = PADROES_VIGENTES.parametrosDeManejo;
  const publicado = publicarPadraoDeManejo(
    criarDocumentoVersionado({ parametros: manejo, tamanhoMaximoDeLote, curvasDeGanho }),
    diaDeTeste('2026-01-05'),
  );
  if (!publicado.ok) {
    throw new ErroInterno(`O padrão de manejo da Fazenda Exemplo não publica: ${JSON.stringify(publicado.erro)}`);
  }
  return publicado.valor;
}

export function criarPlanejamentoDaFazendaExemploEmMemoria(
  cenario: DadosDaLotacaoEmMemoria = {},
): PlanejamentoEmMemoria {
  const lotacao = criarLotacaoDaFazendaExemploEmMemoria(cenario);
  const ajustes = criarRepositorioDeAjustesDaFazendaEmMemoria();
  const documento = padraoDeManejoPublicado();
  return {
    fuso: lotacao.fuso,
    pastagem: lotacao.pastagem,
    rebanho: lotacao.rebanho,
    padroes: {
      lerPadroesVigentes: lotacao.padroes.lerPadroesVigentes,
      lerAjusteDaFazenda: () => Promise.resolve(sucesso(ajustes.ajuste(FAZENDA_EXEMPLO.id)?.ajuste)),
    },
    planejamentos: criarRepositorioDeDocumentosDoAnoEmMemoria<ConteudoDoPlanejamentoForrageiro>(),
    padraoDeManejo: {
      ler: () => Promise.resolve(sucesso(documento)),
      salvar: (salvo) => Promise.resolve(sucesso(salvo)),
    },
    ajustes: {
      ...ajustes,
      ler: () => ajustes.ler(FAZENDA_EXEMPLO.id),
      salvar: (...[, ajuste]: Parameters<typeof ajustes.salvar>) => ajustes.salvar(FAZENDA_EXEMPLO.id, ajuste),
    },
  };
}
