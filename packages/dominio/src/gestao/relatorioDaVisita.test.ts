import { describe, expect, it } from 'vitest';
import { relatorioJunto } from './relatorioDaVisita.ts';

describe('SAA-263 · T-105 · o relatório editado e a observação que chegou do celular', () => {
  it.each([
    { caso: 'nada chegou', lido: 'A', atual: 'A', editado: 'A editado', esperado: 'A editado' },
    {
      caso: 'chegou uma linha',
      lido: 'A',
      atual: 'A\nCocho vazio',
      editado: 'A editado',
      esperado: 'A editado\nCocho vazio',
    },
    {
      caso: 'chegaram duas linhas',
      lido: 'A',
      atual: 'A\nUm\nDois',
      editado: 'A editado',
      esperado: 'A editado\nUm\nDois',
    },
    {
      caso: 'o relatório estava vazio',
      lido: '',
      atual: 'Cocho vazio',
      editado: 'Escrito aqui',
      esperado: 'Escrito aqui\nCocho vazio',
    },
    { caso: 'o texto foi apagado na tela', lido: 'A', atual: 'A\nCocho vazio', editado: '', esperado: 'Cocho vazio' },
    { caso: 'a linha apagada na tela não volta', lido: 'A\nB', atual: 'A\nB\nC', editado: 'A', esperado: 'A\nC' },
    {
      caso: 'a linha que chegou já foi copiada para a tela',
      lido: 'A',
      atual: 'A\nB',
      editado: 'A\nB\nfim',
      esperado: 'A\nB\nfim',
    },
    {
      caso: 'a mesma observação chegou de novo',
      lido: 'A\nB',
      atual: 'A\nB\nB',
      editado: 'A editado\nB',
      esperado: 'A editado\nB\nB',
    },
    {
      caso: 'um texto contido em outro não é repetido',
      lido: 'A',
      atual: 'A\nlimpar',
      editado: 'A\nNão limpar',
      esperado: 'A\nNão limpar\nlimpar',
    },
    { caso: 'a edição já estava gravada', lido: 'A', atual: 'A editado', editado: 'A editado', esperado: 'A editado' },
    {
      caso: 'a edição já gravada recebeu outra linha',
      lido: 'A',
      atual: 'A\nmeu\nC',
      editado: 'A\nmeu',
      esperado: 'A\nmeu\nC',
    },
    {
      caso: 'a troca já gravada recebeu outra linha',
      lido: 'A',
      atual: 'A editado\nC',
      editado: 'A editado',
      esperado: 'A editado\nC',
    },
  ])('$caso', ({ esperado, lido, atual, editado }) => {
    expect(relatorioJunto({ lido, atual, editado })).toEqual({ ok: true, valor: esperado });
  });

  it.each([
    { caso: 'foi reescrito', lido: 'A', atual: 'Outro texto', editado: 'A editado' },
    { caso: 'só continua a mesma linha', lido: 'A', atual: 'A mais', editado: 'A editado' },
    { caso: 'foi apagado', lido: 'A', atual: '', editado: 'A editado' },
    { caso: 'foi reescrito e a tela ficou vazia', lido: 'A', atual: 'Outro texto', editado: '' },
  ])('não junta quando o texto gravado $caso', ({ lido, atual, editado }) => {
    expect(relatorioJunto({ lido, atual, editado })).toEqual({ ok: false, erro: { codigo: 'relatorio_mudou' } });
  });
});
