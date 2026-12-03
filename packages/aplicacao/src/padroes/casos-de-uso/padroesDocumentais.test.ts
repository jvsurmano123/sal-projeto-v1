import {
  paraInstante,
  validarPadraoDocumental,
  type ConteudoDaTrilha,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { criarPadroesDocumentaisEmMemoria } from '../../testes/padroesDocumentaisEmMemoria.ts';
import { CONTEUDOS_DA_VERSAO_1_DOS_PADROES } from '../../testes/padroesDocumentaisNaVersao1.ts';

const DIRETORIA_TECNICA: UsuarioParaAutorizar = { id: 'dt', vinculos: [], equipeMaxima: ['diretoria_tecnica'] };
const GESTOR: UsuarioParaAutorizar = { id: 'gestor', vinculos: [], equipeMaxima: ['gestor'] };
const relogio = { agora: () => paraInstante(Date.parse('2026-12-03T15:00:00Z')) };

const TRILHA: ConteudoDaTrilha = {
  tipo: 'trilha',
  artigos: [{ id: 'a1', titulo: 'Como ler o PBC', trilha: 'Primeiro mês', publico: 'Consultor novo' }],
};

describe('salvar rascunho e publicar padrão documental (D-047, D-046)', () => {
  it('a diretoria técnica salva o rascunho e publica a v1 com vigência no dia de Cuiabá', async () => {
    const padroes = criarPadroesDocumentaisEmMemoria({ autor: DIRETORIA_TECNICA, relogio });
    expect(await padroes.salvarRascunhoDoPadrao(TRILHA)).toEqual({ ok: true, valor: null });
    expect(padroes.documento('trilha')?.rascunho?.conteudo).toEqual(TRILHA);
    expect(await padroes.publicarPadraoDocumental('trilha')).toEqual({ ok: true, valor: null });
    const documento = padroes.documento('trilha');
    expect(documento?.versoes.map(({ numero, vigenteDesde }) => [numero, vigenteDesde])).toEqual([[1, '2026-12-01']]);
    expect(documento?.rascunho).toBeNull();
  });

  it('quem não é da diretoria técnica não edita nem publica', async () => {
    const padroes = criarPadroesDocumentaisEmMemoria({ autor: GESTOR, relogio });
    expect(await padroes.salvarRascunhoDoPadrao(TRILHA)).toEqual({ ok: false, erro: { codigo: 'sem_permissao' } });
    expect(await padroes.publicarPadraoDocumental('trilha')).toEqual({ ok: false, erro: { codigo: 'sem_permissao' } });
    expect(padroes.documento('trilha')).toBeUndefined();
  });

  it('publicar sem rascunho ou com rascunho inválido é recusado e não cria versão', async () => {
    const padroes = criarPadroesDocumentaisEmMemoria({ autor: DIRETORIA_TECNICA, relogio });
    expect(await padroes.publicarPadraoDocumental('trilha')).toEqual({
      ok: false,
      erro: { codigo: 'recusado', motivo: 'sem_rascunho' },
    });
    await padroes.salvarRascunhoDoPadrao({ tipo: 'trilha', artigos: [] });
    expect(await padroes.publicarPadraoDocumental('trilha')).toEqual({
      ok: false,
      erro: { codigo: 'recusado', motivo: 'conteudo_invalido' },
    });
    expect(padroes.documento('trilha')?.versoes).toEqual([]);
  });

  it.each(CONTEUDOS_DA_VERSAO_1_DOS_PADROES.map((conteudo) => [conteudo.tipo, conteudo]))(
    'a v1 provisória de %s (a mesma da migration) é válida',
    (_tipo, conteudo) => {
      expect(validarPadraoDocumental(conteudo).ok).toBe(true);
    },
  );
});
