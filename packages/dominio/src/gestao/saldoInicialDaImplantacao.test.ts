import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { decidirSaldoInicialDaImplantacao, type SituacaoDoSaldoInicial } from './saldoInicialDaImplantacao.ts';

const FAZENDA = 'fazenda-1';

function pessoa(vinculos: UsuarioParaAutorizar['vinculos'], equipeMaxima: UsuarioParaAutorizar['equipeMaxima'] = []) {
  return { id: 'pessoa', vinculos, equipeMaxima };
}

const RESPONSAVEL = pessoa([{ papel: 'consultor_responsavel', fazendaId: FAZENDA }], ['consultor']);
const SECUNDARIO = pessoa([{ papel: 'consultor_secundario', fazendaId: FAZENDA }], ['consultor']);
const DONO = pessoa([{ papel: 'dono_cliente', fazendaId: FAZENDA }]);
const GERENTE = pessoa([{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'gerente', retiros: [] }]);

const ANTES_DE_ABRIR: SituacaoDoSaldoInicial = {
  fazendaId: FAZENDA,
  fazendaAberta: false,
  insumoAtivo: true,
  jaTemSaldoInicial: false,
};

const codigo = (autor: UsuarioParaAutorizar, situacao = ANTES_DE_ABRIR, quilos = 1200) => {
  const decidido = decidirSaldoInicialDaImplantacao(situacao, quilos, autor);
  return decidido.ok ? 'ok' : decidido.erro.codigo;
};

describe('D-313 · D-1032 · saldo inicial do estoque na implantação', () => {
  it('o consultor responsável grava o saldo contado antes de abrir a fazenda, inclusive zero', () => {
    expect(codigo(RESPONSAVEL)).toBe('ok');
    expect(codigo(RESPONSAVEL, ANTES_DE_ABRIR, 0)).toBe('ok');
  });

  it.each([
    ['consultor secundário', SECUNDARIO],
    ['dono do cliente', DONO],
    ['gerente', GERENTE],
  ])('%s não grava o saldo inicial', (...[, autor]) => {
    expect(codigo(autor)).toBe('acao_fora_do_perfil');
  });

  it('depois de abrir a fazenda, a exceção deixa de valer', () => {
    expect(codigo(RESPONSAVEL, { ...ANTES_DE_ABRIR, fazendaAberta: true })).toBe('fazenda_ja_aberta');
  });

  it('um saldo inicial por insumo, sem sobrescrever', () => {
    expect(codigo(RESPONSAVEL, { ...ANTES_DE_ABRIR, jaTemSaldoInicial: true })).toBe('saldo_inicial_ja_gravado');
  });

  it('insumo de fora da fazenda e quilos negativos são recusados', () => {
    expect(codigo(RESPONSAVEL, { ...ANTES_DE_ABRIR, insumoAtivo: false })).toBe('registro_nao_encontrado');
    expect(codigo(RESPONSAVEL, ANTES_DE_ABRIR, -1)).toBe('quilos_invalidos');
  });
});
