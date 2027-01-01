import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { expect, it } from 'vitest';
import { novoItem } from '../testes/aparelhoComPendencias.tsx';
import { descricaoDoLancamento } from './descricaoDoLancamento.ts';

it.each([
  ['America/Cuiaba', '23:37'],
  ['America/Sao_Paulo', '00:37'],
])('SAA-263 · a hora do cartão é a da fazenda em %s', (fuso, hora) => {
  const lancamento = { ...novoItem().lancamento, registradoEm: '2026-12-22T03:37:00.000Z' };
  expect(descricaoDoLancamento({ ...pacoteDoCampoDeTeste(), fuso }, lancamento).detalhe).toContain(hora);
});
