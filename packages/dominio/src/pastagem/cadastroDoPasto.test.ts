import { describe, expect, it } from 'vitest';
import { cabecasDeTeste } from '../testes/index.ts';
import { conferirInativacaoDosPastos, criarCadastroDoPasto } from './cadastroDoPasto.ts';

const CONTEXTO = {
  pastoId: 'pasto-novo',
  retiros: ['retiro-sede', 'retiro-corrego'],
  pastosDaFazenda: [
    { pastoId: 'pasto-01', nome: 'Mata 2' },
    { pastoId: 'pasto-02', nome: 'Reserva' },
  ],
};

describe('T-230 · criarCadastroDoPasto: nome, retiro e área formada do pasto', () => {
  it('aceita o pasto novo com nome sem espaços nas pontas, retiro da fazenda e área positiva', () => {
    expect(
      criarCadastroDoPasto({ nome: '  Capão Alto ', retiroId: 'retiro-sede', areaFormada: 195.7 }, CONTEXTO),
    ).toEqual({
      ok: true,
      valor: {
        nome: 'Capão Alto',
        retiroId: 'retiro-sede',
        areaFormada: 195.7,
        areaCalculada: null,
        valeACalculada: false,
      },
    });
  });

  it('recusa o nome vazio', () => {
    expect(criarCadastroDoPasto({ nome: '   ', retiroId: 'retiro-sede', areaFormada: 10 }, CONTEXTO)).toEqual({
      ok: false,
      erro: { codigo: 'nome_do_pasto_vazio' },
    });
  });

  it('recusa o nome de outro pasto da fazenda, sem diferença de maiúscula ou acento', () => {
    expect(criarCadastroDoPasto({ nome: 'mata 2', retiroId: 'retiro-sede', areaFormada: 10 }, CONTEXTO)).toEqual({
      ok: false,
      erro: { codigo: 'nome_do_pasto_repetido', nome: 'mata 2' },
    });
  });

  it('o próprio pasto pode manter o nome ao trocar de retiro', () => {
    expect(
      criarCadastroDoPasto(
        { nome: 'Mata 2', retiroId: 'retiro-corrego', areaFormada: 104.3 },
        { ...CONTEXTO, pastoId: 'pasto-01' },
      ).ok,
    ).toBe(true);
  });

  it('recusa o retiro que não é da fazenda', () => {
    expect(criarCadastroDoPasto({ nome: 'Novo', retiroId: 'retiro-x', areaFormada: 10 }, CONTEXTO)).toEqual({
      ok: false,
      erro: { codigo: 'retiro_desconhecido', retiroId: 'retiro-x' },
    });
  });

  it.each([0, -3, Number.NaN])('recusa a área formada %s', (areaFormada) => {
    expect(criarCadastroDoPasto({ nome: 'Novo', retiroId: 'retiro-sede', areaFormada }, CONTEXTO)).toEqual({
      ok: false,
      erro: { codigo: 'area_formada_invalida', informado: areaFormada },
    });
  });
});

describe('D-826 · conferirInativacaoDosPastos: excluir pasto é inativar, e pasto com animais não sai', () => {
  it('libera os pastos sem animais', () => {
    expect(
      conferirInativacaoDosPastos([
        { pastoId: 'pasto-01', nome: 'Reserva', cabecas: cabecasDeTeste(0) },
        { pastoId: 'pasto-02', nome: 'Veredão', cabecas: cabecasDeTeste(0) },
      ]),
    ).toEqual({ ok: true, valor: ['pasto-01', 'pasto-02'] });
  });

  it('recusa tudo e aponta os pastos com animais: transfira ou encerre o lote antes', () => {
    const comLote = { pastoId: 'pasto-03', nome: 'Capão Alto', cabecas: cabecasDeTeste(300) };
    expect(
      conferirInativacaoDosPastos([{ pastoId: 'pasto-01', nome: 'Reserva', cabecas: cabecasDeTeste(0) }, comLote]),
    ).toEqual({ ok: false, erro: { codigo: 'pasto_com_animais', pastos: [comLote] } });
  });

  it('sem pasto selecionado não há o que inativar', () => {
    expect(conferirInativacaoDosPastos([])).toEqual({ ok: false, erro: { codigo: 'nenhum_pasto_selecionado' } });
  });
});
