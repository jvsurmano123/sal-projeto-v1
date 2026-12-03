import { describe, expect, it } from 'vitest';
import {
  sucesso,
  VERSAO_REGRA_DA_LOTACAO,
  type RecomendacaoDaLotacao,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { diaDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarRepositorioDeDocumentosEmMemoria,
} from '../../testes/lotacaoEmMemoria.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA_EXEMPLO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
} from '../../testes/fazendaExemplo.ts';
import type { ConteudoDaLotacao } from '../lotacaoConsultada.ts';
import { criarPublicarLotacao } from './publicarLotacao.ts';
import { criarSalvarRecomendacaoDaLotacao } from './salvarRecomendacaoDaLotacao.ts';

const RECOMENDACAO: RecomendacaoDaLotacao = {
  geral: 'Fazenda em atenção na seca: tirar 20 garrotes do Pasto 01 para o Pasto 02.',
  porPasto: [],
};

type Rascunho = { readonly recomendacao: RecomendacaoDaLotacao } | 'sem_rascunho';

async function montarCenario(rascunho: Rascunho = { recomendacao: RECOMENDACAO }) {
  const documentos = criarRepositorioDeDocumentosEmMemoria<ConteudoDaLotacao>();
  const relogio = criarRelogioEmMemoria(instanteDeTeste('2026-08-15T03:30:00Z'));
  let lotes = LOTES_DA_FAZENDA_EXEMPLO;
  const dependencias = {
    pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: PASTAGEM_DA_FAZENDA_EXEMPLO }),
    padroes: criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}),
    rebanho: { lerLotesAtivos: () => Promise.resolve(sucesso(lotes)) },
    relogio,
    documentos,
  };
  if (rascunho !== 'sem_rascunho') {
    await criarSalvarRecomendacaoDaLotacao(dependencias)({
      usuario: CONSULTOR_RESPONSAVEL,
      fazenda: FAZENDA_EXEMPLO,
      data: diaDeTeste('2026-08-14'),
      epoca: 'seca',
      recomendacao: rascunho.recomendacao,
      revisao: 0,
    });
  }
  const gravacoesAntes = documentos.guardados.length;
  const trocarLotes = (novos: typeof lotes) => {
    lotes = novos;
  };
  return { documentos, gravacoesAntes, trocarLotes, publicarLotacao: criarPublicarLotacao(dependencias) };
}

function comando(usuario: UsuarioParaAutorizar = CONSULTOR_RESPONSAVEL) {
  return { usuario, fazenda: FAZENDA_EXEMPLO };
}

describe('D-724 · D-722 · D-099 · publicar a lotação com a recomendação', () => {
  it('publica o rascunho como v1, vigente no dia da fazenda dado pelo Relógio, com as versões usadas', async () => {
    const { documentos, publicarLotacao } = await montarCenario();

    const resultado = await publicarLotacao(comando());

    const vigente = resultado.ok ? resultado.valor.versoes.at(-1) : undefined;
    expect(vigente).toMatchObject({
      numero: 1,
      vigenteDesde: '2026-08-14',
      versoesUsadas: {
        padroes: [
          { tipo: 'forrageiras', numero: 4 },
          { tipo: 'parametros_manejo', numero: 2 },
          { tipo: 'categorias', numero: 1 },
        ],
        regra: VERSAO_REGRA_DA_LOTACAO,
      },
    });
    expect(vigente?.conteudo.recomendacao).toEqual(RECOMENDACAO);
    expect(vigente?.conteudo.lotacao.fazenda.ok && vigente.conteudo.lotacao.fazenda.valor.classificacao.faixa).toBe(
      'amarelo',
    );
    expect(documentos.guardados.at(-1)?.documento).toEqual(resultado.ok && resultado.valor);
    expect(documentos.guardados.at(-1)?.documento.rascunho).toBeNull();
  });

  it('D-722 · publicar recalcula a lotação com o rebanho de hoje, não com o número salvo no rascunho', async () => {
    const { publicarLotacao, documentos, trocarLotes } = await montarCenario();
    const doRascunho = documentos.guardados.at(-1)?.documento.rascunho?.conteudo.lotacao.fazenda;
    trocarLotes(LOTES_DA_FAZENDA_EXEMPLO.filter(({ loteId }) => loteId !== 'lote-bois'));

    const resultado = await publicarLotacao(comando());

    const publicada = resultado.ok ? resultado.valor.versoes.at(-1)?.conteudo.lotacao.fazenda : undefined;
    expect(doRascunho?.ok && doRascunho.valor.cabecas).toBe(447);
    expect(publicada?.ok && publicada.valor.cabecas).toBe(360);
  });

  it('D-099 · recusa publicar sem a recomendação geral do consultor e nada é gravado', async () => {
    const { documentos, gravacoesAntes, publicarLotacao } = await montarCenario({
      recomendacao: { geral: ' ', porPasto: [] },
    });

    expect(await publicarLotacao(comando())).toEqual({
      ok: false,
      erro: { codigo: 'conteudo_invalido', motivo: { codigo: 'recomendacao_geral_vazia' } },
    });
    expect(documentos.guardados).toHaveLength(gravacoesAntes);
  });

  it('sem rascunho salvo, não há o que publicar', async () => {
    const { documentos, publicarLotacao } = await montarCenario('sem_rascunho');

    expect(await publicarLotacao(comando())).toEqual({ ok: false, erro: { codigo: 'sem_rascunho' } });
    expect(documentos.guardados).toEqual([]);
  });

  it('D-714 · só o consultor responsável publica: o secundário recebe a recusa e nada é gravado', async () => {
    const { documentos, gravacoesAntes, publicarLotacao } = await montarCenario();

    expect(await publicarLotacao(comando(CONSULTOR_SECUNDARIO))).toMatchObject({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'publicar_lotacao' },
    });
    expect(documentos.guardados).toHaveLength(gravacoesAntes);
  });

  it('D-714 · sem vínculo com a fazenda: erro de autorização e nada gravado', async () => {
    const { documentos, gravacoesAntes, publicarLotacao } = await montarCenario();

    expect(await publicarLotacao(comando(CONSULTOR_DE_OUTRA_FAZENDA))).toEqual({
      ok: false,
      erro: { codigo: 'sem_vinculo_com_a_fazenda', acao: 'publicar_lotacao', fazendaId: FAZENDA_EXEMPLO.id },
    });
    expect(documentos.guardados).toHaveLength(gravacoesAntes);
  });
});
