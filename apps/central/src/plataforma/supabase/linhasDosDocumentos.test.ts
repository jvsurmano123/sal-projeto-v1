import { describe, expect, it } from 'vitest';
import {
  documentoVersionadoDasLinhas,
  recomendacoesDasLinhas,
  type LinhaDaVersaoDoDocumento,
} from './linhasDosDocumentos';

const PUBLICADA: LinhaDaVersaoDoDocumento = {
  id: 'v1',
  numero: 1,
  estado: 'publicada',
  vigente_desde: '2026-01-01',
  padrao_versoes: { forrageiras: 1, parametros_manejo: 1 },
  regra_versao: '1.0.0',
};

const RASCUNHO: LinhaDaVersaoDoDocumento = {
  id: 'v2',
  numero: 2,
  estado: 'rascunho',
  vigente_desde: null,
  padrao_versoes: {},
  regra_versao: '1.0.0',
};

const CONTEUDOS = new Map([
  ['v1', 'conteúdo publicado'],
  ['v2', 'conteúdo em edição'],
]);

describe('D-724 · ENG-037 · documento versionado lido do banco', () => {
  it('fazenda sem o documento não tem documento', () => {
    expect(documentoVersionadoDasLinhas([], CONTEUDOS)).toEqual({ ok: true, valor: undefined });
  });

  it('versão publicada traz vigência, padrões usados e regra; o rascunho é baseado na última publicada', () => {
    expect(documentoVersionadoDasLinhas([RASCUNHO, PUBLICADA], CONTEUDOS)).toEqual({
      ok: true,
      valor: {
        versoes: [
          {
            numero: 1,
            conteudo: 'conteúdo publicado',
            vigenteDesde: '2026-01-01',
            versoesUsadas: {
              padroes: [
                { tipo: 'forrageiras', numero: 1 },
                { tipo: 'parametros_manejo', numero: 1 },
              ],
              regra: 1,
            },
          },
        ],
        rascunho: { conteudo: 'conteúdo em edição', baseadoNa: 1 },
      },
    });
  });

  it('rascunho sem versão publicada não é baseado em nenhuma', () => {
    const resultado = documentoVersionadoDasLinhas([{ ...RASCUNHO, numero: 1 }], CONTEUDOS);

    expect(resultado.ok && resultado.valor).toEqual({
      versoes: [],
      rascunho: { conteudo: 'conteúdo em edição', baseadoNa: null },
    });
  });

  it('versão publicada sem vigência, com padrão desconhecido ou sem regra é linha inválida', () => {
    expect(documentoVersionadoDasLinhas([{ ...PUBLICADA, vigente_desde: null }], CONTEUDOS).ok).toBe(false);
    expect(documentoVersionadoDasLinhas([{ ...PUBLICADA, padrao_versoes: { chuva: 1 } }], CONTEUDOS).ok).toBe(false);
    expect(documentoVersionadoDasLinhas([{ ...PUBLICADA, padrao_versoes: [] }], CONTEUDOS).ok).toBe(false);
    expect(documentoVersionadoDasLinhas([{ ...PUBLICADA, regra_versao: null }], CONTEUDOS).ok).toBe(false);
  });
});

describe('D-099 · recomendação da lotação por versão do documento', () => {
  it('a linha sem pasto é a recomendação geral; as outras são por pasto; versão sem linha fica em branco', () => {
    const recomendacoes = recomendacoesDasLinhas(
      ['v1', 'v2'],
      [
        { documento_versao_id: 'v1', pasto_id: null, texto: 'Segurar a entrada de garrotes.' },
        { documento_versao_id: 'v1', pasto_id: 'pasto-11', texto: 'Tirar 40 garrotes.' },
      ],
    );

    expect(recomendacoes.get('v1')).toEqual({
      geral: 'Segurar a entrada de garrotes.',
      porPasto: [{ pastoId: 'pasto-11', texto: 'Tirar 40 garrotes.' }],
    });
    expect(recomendacoes.get('v2')).toEqual({ geral: '', porPasto: [] });
  });
});
