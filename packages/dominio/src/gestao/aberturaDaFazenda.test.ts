import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { decidirAberturaDaFazenda, faltasParaAbrirFazenda, type ResumoParaAbrirFazenda } from './aberturaDaFazenda.ts';

const FAZENDA = 'fazenda-1';
const CONSULTOR: UsuarioParaAutorizar = {
  id: 'bruno',
  equipeMaxima: ['consultor'],
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
};
const GERENTE: UsuarioParaAutorizar = {
  id: 'gerente',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'gerente', retiros: [] }],
};
const COMPLETO: ResumoParaAbrirFazenda = {
  fazendaId: FAZENDA,
  abertura: null,
  retiros: 1,
  pastos: 4,
  lotes: 2,
  lotesIncompletos: 0,
  donoConvidado: true,
};

describe('D-965 · D-311 · abrir a fazenda só com o mínimo completo', () => {
  it('com tudo preenchido e o dono convidado, decide abrir', () => {
    expect(decidirAberturaDaFazenda(COMPLETO, CONSULTOR)).toEqual({ ok: true, valor: { tipo: 'abrir' } });
  });

  it.each([
    ['retiro', { retiros: 0 }],
    ['pasto', { pastos: 0 }],
    ['lote', { lotes: 0 }],
    ['lote_sem_cabecas', { lotesIncompletos: 1 }],
    ['dono', { donoConvidado: false }],
  ] as const)('recusa sem %s, com o erro tipado do item que falta', (item, parte) => {
    expect(decidirAberturaDaFazenda({ ...COMPLETO, ...parte }, CONSULTOR)).toEqual({
      ok: false,
      erro: { codigo: 'minimo_para_abrir_incompleto', campo: item, faltando: [item] },
    });
  });

  it('lista todos os itens que faltam, na ordem do assistente', () => {
    expect(
      faltasParaAbrirFazenda({ retiros: 0, pastos: 0, lotes: 0, lotesIncompletos: 0, donoConvidado: false }),
    ).toEqual(['retiro', 'pasto', 'lote', 'dono']);
  });

  it('fazenda já aberta devolve a abertura gravada, sem abrir de novo', () => {
    const abertura = { abertaEm: '2026-12-10T15:00:00.000Z', abertaPor: 'bruno' };
    expect(decidirAberturaDaFazenda({ ...COMPLETO, abertura, retiros: 0 }, CONSULTOR)).toEqual({
      ok: true,
      valor: { tipo: 'ja_aberta', abertura },
    });
  });

  it('D-1033 · o consultor secundário não abre a fazenda; só o responsável', () => {
    const secundario: UsuarioParaAutorizar = {
      ...CONSULTOR,
      vinculos: [{ papel: 'consultor_secundario', fazendaId: FAZENDA }],
    };
    expect(decidirAberturaDaFazenda(COMPLETO, secundario)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil' },
    });
  });

  it('só o consultor da fazenda abre', () => {
    expect(decidirAberturaDaFazenda(COMPLETO, GERENTE)).toEqual({ ok: false, erro: { codigo: 'acao_fora_do_perfil' } });
    expect(decidirAberturaDaFazenda({ ...COMPLETO, fazendaId: 'outra' }, CONSULTOR)).toEqual({
      ok: false,
      erro: { codigo: 'sem_vinculo_com_a_fazenda' },
    });
  });
});
