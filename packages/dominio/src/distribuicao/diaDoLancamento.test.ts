import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { diaDeTeste } from '../testes/index.ts';
import { validarDiaDoLancamento } from './diaDoLancamento.ts';

const FAZENDA = { id: 'fazenda-exemplo' };
const HOJE = diaDeTeste('2026-12-02');

function daFazenda(perfil: 'admin' | 'gerente' | 'capataz' | 'suplementador', retiros: ReadonlyArray<string> = []) {
  return {
    id: `usuario-${perfil}`,
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA.id, perfil, retiros }],
    equipeMaxima: [],
  } as const satisfies UsuarioParaAutorizar;
}

function pedido(usuario: UsuarioParaAutorizar, modo: 'hoje' | 'retroativo', dia: string) {
  return { usuario, fazenda: FAZENDA, retiroId: 'retiro-sede', modo, diaDoFato: diaDeTeste(dia), hojeNaFazenda: HOJE };
}

describe('D-710 · D-730 · lançamento de hoje usa o dia da fazenda', () => {
  it('o suplementador lança no dia de hoje da fazenda', () => {
    expect(validarDiaDoLancamento(pedido(daFazenda('suplementador'), 'hoje', '2026-12-02'))).toEqual({
      ok: true,
      valor: HOJE,
    });
  });

  it('fora do modo correção, dia do fato diferente de hoje é recusado', () => {
    expect(validarDiaDoLancamento(pedido(daFazenda('admin'), 'hoje', '2026-11-30'))).toEqual({
      ok: false,
      erro: { codigo: 'dia_do_fato_fora_de_hoje', diaDoFato: diaDeTeste('2026-11-30'), hojeNaFazenda: HOJE },
    });
  });

  it('D-057 · o capataz não lança em retiro que não é dele', () => {
    expect(
      validarDiaDoLancamento(pedido(daFazenda('capataz', ['retiro-corrego']), 'hoje', '2026-12-02')),
    ).toMatchObject({ ok: false, erro: { codigo: 'retiro_fora_do_escopo', retiroId: 'retiro-sede' } });
  });
});

describe('D-710 · D-855 · T-513 · lançamento retroativo (modo correção) só para o admin, no passado', () => {
  it('o admin lança num dia passado da fazenda', () => {
    expect(validarDiaDoLancamento(pedido(daFazenda('admin'), 'retroativo', '2026-11-28'))).toEqual({
      ok: true,
      valor: diaDeTeste('2026-11-28'),
    });
  });

  it('quem não é admin não lança no passado', () => {
    for (const perfil of ['gerente', 'capataz', 'suplementador'] as const) {
      expect(
        validarDiaDoLancamento(pedido(daFazenda(perfil, ['retiro-sede']), 'retroativo', '2026-11-28')),
      ).toMatchObject({ ok: false, erro: { codigo: 'acao_fora_do_perfil', acao: 'lancar_distribuicao_retroativa' } });
    }
  });

  it('nunca no futuro do dia da fazenda, nem para o admin', () => {
    expect(validarDiaDoLancamento(pedido(daFazenda('admin'), 'retroativo', '2026-12-03'))).toEqual({
      ok: false,
      erro: { codigo: 'dia_do_fato_no_futuro', diaDoFato: diaDeTeste('2026-12-03'), hojeNaFazenda: HOJE },
    });
  });

  it('o modo correção pede um dia passado: hoje volta para o lançamento normal', () => {
    expect(validarDiaDoLancamento(pedido(daFazenda('admin'), 'retroativo', '2026-12-02'))).toEqual({
      ok: false,
      erro: { codigo: 'retroativo_sem_dia_passado', hojeNaFazenda: HOJE },
    });
  });
});
