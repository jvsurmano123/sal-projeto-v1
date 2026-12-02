import { describe, expect, it } from 'vitest';
import { instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarLeitorDeRebanhoEmMemoria,
  criarRepositorioDeDocumentosEmMemoria,
} from '../../testes/lotacaoEmMemoria.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  FAZENDA_EXEMPLO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
  VAQUEIRO,
} from '../../testes/fazendaExemplo.ts';
import type { ConteudoDaLotacao } from '../lotacaoConsultada.ts';
import { REVISAO_DE_DOCUMENTO_NOVO } from '../../documento-versionado/portas.ts';
import { criarAbrirDocumentoDaLotacao } from './abrirDocumentoDaLotacao.ts';
import { criarSalvarRecomendacaoDaLotacao } from './salvarRecomendacaoDaLotacao.ts';

const RECOMENDACAO = { geral: 'Aliviar o Pasto 01.', porPasto: [] };

async function montar(cenario: 'com_rascunho' | 'sem_documento') {
  const documentos = criarRepositorioDeDocumentosEmMemoria<ConteudoDaLotacao>();
  if (cenario === 'com_rascunho') {
    await criarSalvarRecomendacaoDaLotacao({
      pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: PASTAGEM_DA_FAZENDA_EXEMPLO }),
      padroes: criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}),
      rebanho: criarLeitorDeRebanhoEmMemoria({ [FAZENDA_EXEMPLO.id]: LOTES_DA_FAZENDA_EXEMPLO }),
      relogio: criarRelogioEmMemoria(instanteDeTeste('2026-08-15T03:30:00Z')),
      documentos,
    })({
      usuario: CONSULTOR_RESPONSAVEL,
      fazenda: FAZENDA_EXEMPLO,
      epoca: 'seca',
      recomendacao: RECOMENDACAO,
      revisao: REVISAO_DE_DOCUMENTO_NOVO,
    });
  }
  return { documentos, abrirDocumentoDaLotacao: criarAbrirDocumentoDaLotacao({ documentos }) };
}

describe('T-290 · D-724 · abrir o documento da lotação da fazenda', () => {
  it('devolve o documento guardado com o rascunho e as versões', async () => {
    const { documentos, abrirDocumentoDaLotacao } = await montar('com_rascunho');

    const resultado = await abrirDocumentoDaLotacao({ usuario: VAQUEIRO, fazenda: FAZENDA_EXEMPLO });

    expect(resultado).toEqual({ ok: true, valor: await documentos.buscar(FAZENDA_EXEMPLO.id) });
    expect(resultado.ok && resultado.valor?.rascunho?.conteudo.recomendacao).toEqual(RECOMENDACAO);
  });

  it('fazenda sem lotação salva devolve nenhum documento, sem erro', async () => {
    const { abrirDocumentoDaLotacao } = await montar('sem_documento');

    expect(await abrirDocumentoDaLotacao({ usuario: VAQUEIRO, fazenda: FAZENDA_EXEMPLO })).toEqual({
      ok: true,
      valor: undefined,
    });
  });

  it('D-714 · sem vínculo com a fazenda, devolve o erro de autorização', async () => {
    const { abrirDocumentoDaLotacao } = await montar('sem_documento');

    const resultado = await abrirDocumentoDaLotacao({ usuario: CONSULTOR_DE_OUTRA_FAZENDA, fazenda: FAZENDA_EXEMPLO });

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'sem_vinculo_com_a_fazenda' } });
  });
});
