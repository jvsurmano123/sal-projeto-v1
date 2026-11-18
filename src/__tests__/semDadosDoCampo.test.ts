import { describe, it, expect } from 'vitest';
import { aparelhoSemDados } from '@/lib/semDadosDoCampo';
import { metaSemConteudo, TABELAS_DO_PACOTE, TABELAS_OPCIONAIS_DO_PACOTE, type MetaEscopo } from '@/lib/bancoLocal';

const obrigatorias = TABELAS_DO_PACOTE.filter((t) => !TABELAS_OPCIONAIS_DO_PACOTE.has(t));
const metaCom = (valor: number) => ({ contagens: Object.fromEntries(obrigatorias.map((t) => [t, valor])) }) as Pick<MetaEscopo, 'contagens'>;
const base = { temEscopo: true, carregandoMeta: false, online: true, atualizando: false };

describe('aparelhoSemDados', () => {
  it('sem escopo ou lendo a meta: nunca avisa', () => {
    expect(aparelhoSemDados({ ...base, temEscopo: false, meta: undefined, online: false })).toBe(false);
    expect(aparelhoSemDados({ ...base, carregandoMeta: true, meta: undefined, online: false })).toBe(false);
  });
  it('sem pacote: só avisa sem internet', () => {
    expect(aparelhoSemDados({ ...base, meta: undefined, online: false })).toBe(true);
    expect(aparelhoSemDados({ ...base, meta: undefined, online: true })).toBe(false);
  });
  it('pacote gravado sem conteúdo: avisa mesmo com internet, menos durante o download', () => {
    expect(aparelhoSemDados({ ...base, meta: metaCom(0) })).toBe(true);
    expect(aparelhoSemDados({ ...base, meta: metaCom(0), online: false })).toBe(true);
    expect(aparelhoSemDados({ ...base, meta: metaCom(0), atualizando: true })).toBe(false);
  });
  it('pacote com conteúdo: não avisa', () => {
    expect(aparelhoSemDados({ ...base, meta: metaCom(1), online: false })).toBe(false);
  });
});

describe('metaSemConteudo', () => {
  it('meta ausente ou legada sem contagens não conta como vazia', () => {
    expect(metaSemConteudo(undefined)).toBe(false);
    expect(metaSemConteudo({} as Pick<MetaEscopo, 'contagens'>)).toBe(false);
    expect(metaSemConteudo(metaCom(0))).toBe(true);
  });
});
