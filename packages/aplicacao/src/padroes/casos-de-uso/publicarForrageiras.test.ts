import { describe, expect, it } from 'vitest';
import {
  ErroInterno,
  parametrosPorForrageira,
  sucesso,
  tabelaDeForrageirasVigente,
  VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS,
  type RecomendacaoDaLotacao,
} from '@central/dominio';
import { diaDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import { criarLeitorDoCadastroDaPastagemEmMemoria } from '../../testes/pastagemEmMemoria.ts';
import { CADASTRO_DA_FAZENDA_EXEMPLO } from '../../testes/pastosDaFazendaExemplo.ts';
import {
  ANGOLA,
  BRAQUIARAO,
  CONSULTOR,
  DIRETORIA_TECNICA,
  GESTOR,
  montarCenarioDosPadroes,
  PUBLICACAO,
  publicarForrageirasDoNucleo,
  TABELA_DO_NUCLEO,
  tabelaComBraquiarao,
} from '../../testes/cenarioDosPadroes.ts';
import {
  CONSULTOR_RESPONSAVEL,
  FAZENDA_EXEMPLO,
  idDoPasto,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
} from '../../testes/fazendaExemplo.ts';
import {
  criarLeitorDePastagemEmMemoria,
  criarLeitorDeRebanhoEmMemoria,
  criarRepositorioDeDocumentosEmMemoria,
} from '../../testes/lotacaoEmMemoria.ts';
import type { ConteudoDaLotacao } from '../../pastagem/lotacaoConsultada.ts';
import type { LeitorDePadroes } from '../../pastagem/portas.ts';
import { criarConsultarLotacao } from '../../pastagem/casos-de-uso/consultarLotacao.ts';
import { criarPublicarLotacao } from '../../pastagem/casos-de-uso/publicarLotacao.ts';
import { criarSalvarRecomendacaoDaLotacao } from '../../pastagem/casos-de-uso/salvarRecomendacaoDaLotacao.ts';
import type { RepositorioDasForrageirasEmMemoria } from '../../testes/padroesEmMemoria.ts';

describe('D-047 · D-046 · T-602 · publicarForrageiras: publicar gera nova versão e a publicada não muda', () => {
  it('publica a v1 no dia da Máxima com a versão da regra e fecha o rascunho', async () => {
    const cenario = montarCenarioDosPadroes();
    await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: TABELA_DO_NUCLEO });

    const publicado = await cenario.publicarForrageiras(PUBLICACAO);

    expect(publicado).toEqual({
      ok: true,
      valor: {
        rascunho: null,
        versoes: [
          {
            numero: 1,
            conteudo: TABELA_DO_NUCLEO,
            vigenteDesde: diaDeTeste('2027-01-10'),
            versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS },
          },
        ],
      },
    });
    expect(cenario.forrageiras.documento()).toEqual(publicado.ok ? publicado.valor : undefined);
  });

  it('D-047 · publicar a v2 acrescenta a versão e mantém a v1 igual', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarForrageirasDoNucleo(cenario);
    const v1 = cenario.forrageiras.documento()?.versoes[0];
    await cenario.editarForrageiras({
      usuario: DIRETORIA_TECNICA,
      tabela: tabelaComBraquiarao({ diferimento: 6_000 }),
    });

    const publicado = await cenario.publicarForrageiras(PUBLICACAO);

    expect(publicado.ok && publicado.valor.versoes.map((versao) => versao.numero)).toEqual([1, 2]);
    expect(publicado.ok && publicado.valor.versoes[0]).toEqual(v1);
  });

  it('T-602 · D-913 · não publica com diferimento acima da produção e mantém o rascunho', async () => {
    const cenario = montarCenarioDosPadroes();
    const invalida = tabelaComBraquiarao({ diferimento: 12_000 });
    await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: invalida });

    const publicado = await cenario.publicarForrageiras(PUBLICACAO);

    expect(publicado).toEqual({
      ok: false,
      erro: {
        codigo: 'conteudo_invalido',
        motivo: {
          codigo: 'forrageira_invalida',
          forrageira: 'braquiarao',
          motivo: { codigo: 'diferimento_acima_da_producao_potencial', diferimento: 12_000, producaoPotencial: 11_000 },
        },
      },
    });
    expect(cenario.forrageiras.documento()?.rascunho?.conteudo).toEqual(invalida);
  });

  it('T-602 · não publica com nome repetido', async () => {
    const cenario = montarCenarioDosPadroes();
    const repetida = { forrageiras: [BRAQUIARAO, { ...ANGOLA, nome: 'Braquiarão' }] };
    await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: repetida });

    const publicado = await cenario.publicarForrageiras(PUBLICACAO);

    expect(publicado.ok || publicado.erro).toMatchObject({
      codigo: 'conteudo_invalido',
      motivo: { codigo: 'nome_da_forrageira_repetido' },
    });
  });

  it('sem rascunho não há o que publicar', async () => {
    const cenario = montarCenarioDosPadroes();

    expect(await cenario.publicarForrageiras(PUBLICACAO)).toEqual({ ok: false, erro: { codigo: 'sem_rascunho' } });
  });

  it.each([
    ['o consultor', CONSULTOR],
    ['o gestor', GESTOR],
  ])('D-046 · %s não publica as forrageiras', async (_ator, usuario) => {
    const cenario = montarCenarioDosPadroes();
    await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: TABELA_DO_NUCLEO });

    expect(await cenario.publicarForrageiras({ ...PUBLICACAO, usuario })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_papel_na_equipe', acao: 'publicar_padroes_maxima' },
    });
    expect(cenario.forrageiras.documento()?.versoes).toEqual([]);
  });

  it('devolve a falha de conexão ao ler as forrageiras', async () => {
    const cenario = montarCenarioDosPadroes();
    cenario.forrageiras.falharAoLer({ codigo: 'sem_conexao' });

    expect(await cenario.publicarForrageiras(PUBLICACAO)).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});

const RECOMENDACAO: RecomendacaoDaLotacao = { geral: 'Manter os lotes onde estão.', porPasto: [] };

const PASTAGEM_PELO_CODIGO = {
  ...PASTAGEM_DA_FAZENDA_EXEMPLO,
  parametros: PASTAGEM_DA_FAZENDA_EXEMPLO.parametros.map((parametros) => ({
    ...parametros,
    forrageiraId: BRAQUIARAO.codigo,
  })),
};

function leitorDePadroesPelaTabelaVigente(forrageiras: RepositorioDasForrageirasEmMemoria): LeitorDePadroes {
  return {
    lerPadroesVigentes: () => {
      const documento = forrageiras.documento();
      const vigente = documento === undefined ? undefined : tabelaDeForrageirasVigente(documento);
      if (vigente === undefined) throw new ErroInterno('tabela de forrageiras sem versão publicada no teste');
      return Promise.resolve(
        sucesso({
          ...PADROES_VIGENTES,
          forrageiras: { versao: vigente.versao.numero, parametros: parametrosPorForrageira(vigente) },
        }),
      );
    },
    lerAjusteDaFazenda: () => Promise.resolve(sucesso(undefined)),
  };
}

function montarLotacaoComAsForrageiras(forrageiras: RepositorioDasForrageirasEmMemoria) {
  const relogio = criarRelogioEmMemoria(instanteDeTeste('2026-08-15T03:30:00Z'));
  const dependencias = {
    pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: PASTAGEM_PELO_CODIGO }),
    padroes: leitorDePadroesPelaTabelaVigente(forrageiras),
    rebanho: criarLeitorDeRebanhoEmMemoria({ [FAZENDA_EXEMPLO.id]: LOTES_DA_FAZENDA_EXEMPLO }),
    cadastro: criarLeitorDoCadastroDaPastagemEmMemoria(CADASTRO_DA_FAZENDA_EXEMPLO),
    relogio,
  };
  const documentos = criarRepositorioDeDocumentosEmMemoria<ConteudoDaLotacao>();
  const pedido = { usuario: CONSULTOR_RESPONSAVEL, fazenda: FAZENDA_EXEMPLO, epoca: 'seca' } as const;
  return {
    documentos,
    consultar: async () => {
      const consultada = await criarConsultarLotacao(dependencias)(pedido);
      if (!consultada.ok) throw new ErroInterno('lotação não consultada no teste');
      return consultada.valor;
    },
    publicarPlano: async () => {
      await criarSalvarRecomendacaoDaLotacao({ ...dependencias, documentos })({
        ...pedido,
        recomendacao: RECOMENDACAO,
        revisao: 0,
      });
      return criarPublicarLotacao({ ...dependencias, documentos })({
        usuario: CONSULTOR_RESPONSAVEL,
        fazenda: FAZENDA_EXEMPLO,
      });
    },
  };
}

function suporteNaSecaDoPasto1(
  lotacao: Awaited<ReturnType<ReturnType<typeof montarLotacaoComAsForrageiras>['consultar']>>,
) {
  const pasto = lotacao.pastos.find(({ pastoId }) => pastoId === idDoPasto(1));
  return pasto?.situacao === 'calculada' ? Math.round(pasto.suporteNasEpocas.naSeca) : undefined;
}

describe('D-047 · D-722 · T-602 · a versão nova das forrageiras muda o cálculo vivo e o plano publicado guarda a dele', () => {
  it('a lotação passa a usar a v2 e a lotação publicada antes continua com a v1', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarForrageirasDoNucleo(cenario);
    const lotacao = montarLotacaoComAsForrageiras(cenario.forrageiras);
    const naV1 = await lotacao.consultar();
    const plano = await lotacao.publicarPlano();
    await cenario.editarForrageiras({
      usuario: DIRETORIA_TECNICA,
      tabela: tabelaComBraquiarao({ diferimento: 5_500 }),
    });
    await cenario.publicarForrageiras(PUBLICACAO);

    const naV2 = await lotacao.consultar();

    expect([suporteNaSecaDoPasto1(naV1), suporteNaSecaDoPasto1(naV2)]).toEqual([605, 512]);
    expect(naV2.versoesUsadas.padroes).toContainEqual({ tipo: 'forrageiras', numero: 2 });
    const versoesDoPlano = (await lotacao.documentos.buscar(FAZENDA_EXEMPLO.id))?.versoes.at(-1)?.versoesUsadas;
    expect(plano.ok).toBe(true);
    expect(versoesDoPlano?.padroes).toContainEqual({ tipo: 'forrageiras', numero: 1 });
  });
});
