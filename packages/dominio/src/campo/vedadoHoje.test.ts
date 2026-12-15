import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import {
  HOJE_NO_CAMPO,
  IDS_DO_CAMPO as I,
  lancamentoDeTeste,
  pacoteDoCampoDeTeste,
  usuarioDoCampo,
} from '../testes/index.ts';
import { aplicarLancamento } from './aplicarLancamento.ts';
import { efeitosDoLancamento } from './efeitosDoLancamento.ts';
import type { FatoDoCampo, PayloadsDoCampo } from './lancamento.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';
import { autorizarLancamento } from './permissaoDoLancamento.ts';

const PLANEJADA = {
  id: '00000000-0000-4000-8953-000000000001',
  pastoId: I.pastoBuriti,
  inicio: '2026-12-01',
  fim: '2027-01-31',
  motivo: 'vedacao',
};

const VEDADO_HOJE: PayloadsDoCampo['vedacao'] = {
  pastoId: I.pastoBuriti,
  inicio: HOJE_NO_CAMPO,
  fim: PLANEJADA.fim,
  motivo: 'vedacao',
  motivoOutro: null,
  realizado: true,
};

function fato(mudancas: Partial<PayloadsDoCampo['vedacao']> = {}): FatoDoCampo {
  return { tipo: 'vedacao', payload: { ...VEDADO_HOJE, ...mudancas } };
}

function comPlanejada(mudancas: Partial<PacoteDoCampo> = {}): PacoteDoCampo {
  return pacoteDoCampoDeTeste({ vedacoesPlanejadas: [PLANEJADA], ...mudancas });
}

function codigo(pacote: PacoteDoCampo, fatoDoCampo: FatoDoCampo, diaFato = HOJE_NO_CAMPO): string {
  const aplicado = aplicarLancamento(pacote, lancamentoDeTeste(fatoDoCampo, { diaFato }), HOJE_NO_CAMPO);
  return aplicado.ok ? 'aceito' : aplicado.erro.codigo;
}

function daMaxima(papel: 'consultor_responsavel' | 'dono_cliente'): UsuarioParaAutorizar {
  return { id: I.usuario, vinculos: [{ papel, fazendaId: I.fazenda }], equipeMaxima: [] };
}

function decisao(usuario: UsuarioParaAutorizar, fatoDoCampo: FatoDoCampo = fato()): string {
  const autorizado = autorizarLancamento(comPlanejada(), fatoDoCampo, usuario);
  return autorizado.ok ? autorizado.valor : autorizado.erro.codigo;
}

describe('D-953 · vedado hoje: quem confirma', () => {
  it.each(['capataz', 'gerente'] as const)('o %s confirma a vedação planejada', (perfil) => {
    expect(decisao(usuarioDoCampo(perfil))).toBe('pode');
  });

  it.each(['vaqueiro', 'suplementador', 'admin', 'leitura'] as const)('o %s não confirma', (perfil) => {
    expect(decisao(usuarioDoCampo(perfil))).toBe('acao_fora_do_perfil');
  });

  it.each(['consultor_responsavel', 'dono_cliente'] as const)('o %s não confirma', (papel) => {
    expect(decisao(daMaxima(papel))).toBe('acao_fora_do_perfil');
  });

  it('sem o marcador, a vedação continua sendo do planejamento do consultor', () => {
    const doConsultor = fato({ realizado: undefined, inicio: '2027-03-01', fim: '2027-03-05' });
    expect(decisao(daMaxima('consultor_responsavel'), doConsultor)).toBe('pode');
    expect(decisao(usuarioDoCampo('capataz'), doConsultor)).toBe('acao_fora_do_perfil');
  });
});

describe('D-953 · vedado hoje: a regra no pasto', () => {
  it('sem vedação planejada cobrindo o dia, recusa', () => {
    expect(codigo(pacoteDoCampoDeTeste(), fato())).toBe('sem_vedacao_planejada');
  });

  it('com o início diferente do dia do lançamento, recusa', () => {
    expect(codigo(comPlanejada(), fato({ inicio: '2026-12-02' }))).toBe('dia_fora_de_hoje');
  });

  it('no futuro, recusa', () => {
    expect(codigo(comPlanejada(), fato({ inicio: '2026-12-04' }), '2026-12-04')).toBe('dia_no_futuro');
  });

  it('com fim ou motivo diferentes do planejado, recusa', () => {
    expect(codigo(comPlanejada(), fato({ fim: '2027-01-10' }))).toBe('fora_da_vedacao_planejada');
    expect(codigo(comPlanejada(), fato({ motivo: 'reforma' }))).toBe('fora_da_vedacao_planejada');
  });

  it('uma vedação antiga sem realização não bloqueia; uma já realizada bloqueia', () => {
    const antiga = { pastoId: I.pastoBuriti, inicio: '2026-11-20', fim: '2026-12-31', motivo: 'vedacao' };
    expect(codigo(comPlanejada({ vedacoes: [antiga] }), fato())).toBe('aceito');
    const realizada = { ...antiga, realizadoEm: '2026-11-20' };
    expect(codigo(comPlanejada({ vedacoes: [realizada] }), fato())).toBe('vedacao_sobreposta');
  });

  it('o efeito leva o dia em que foi vedado para a gravação', () => {
    const pacote = comPlanejada();
    const lancamento = lancamentoDeTeste(fato());
    const aplicado = aplicarLancamento(pacote, lancamento, HOJE_NO_CAMPO);
    if (!aplicado.ok) throw new Error(aplicado.erro.codigo);
    expect(efeitosDoLancamento(pacote, aplicado.valor, lancamento).vedacoes).toEqual([
      {
        pastoId: I.pastoBuriti,
        inicio: HOJE_NO_CAMPO,
        fim: PLANEJADA.fim,
        motivo: 'vedacao',
        realizadoEm: HOJE_NO_CAMPO,
      },
    ]);
  });
});
