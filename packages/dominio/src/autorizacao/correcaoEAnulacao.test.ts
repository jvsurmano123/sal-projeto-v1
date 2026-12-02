import { describe, expect, it } from 'vitest';
import { autorizar, type AcaoNaFazenda, type PerfilDaFazenda, type UsuarioParaAutorizar } from './autorizar.ts';
import { MATRIZ_PADRAO_DE_PERMISSOES } from './matrizDePermissoes.ts';

const FAZENDA = { id: 'fazenda-boa-vista' };

function daFazenda(id: string, perfil: PerfilDaFazenda): UsuarioParaAutorizar {
  return {
    id,
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA.id, perfil, retiros: [] }],
    equipeMaxima: [],
  };
}

function corrigir(autorId: string, mes: 'aberto' | 'fechado'): AcaoNaFazenda {
  return { tipo: 'corrigir_lancamento', autorId, mes };
}

const ANULAR: AcaoNaFazenda = { tipo: 'anular_lancamento' };

describe('D-335 · quem lançou corrige o próprio lançamento até o mês ser fechado', () => {
  it.each(['suplementador', 'capataz', 'vaqueiro'] as const)(
    '%s corrige o próprio lançamento com o mês aberto',
    (perfil) => {
      expect(autorizar(daFazenda('ana', perfil), corrigir('ana', 'aberto'), FAZENDA).ok).toBe(true);
    },
  );

  it('o consultor corrige o que ele mesmo lançou na visita (D-318, D-891)', () => {
    const consultor: UsuarioParaAutorizar = {
      id: 'bruno',
      vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA.id }],
      equipeMaxima: ['consultor'],
    };

    expect(autorizar(consultor, corrigir('bruno', 'aberto'), FAZENDA).ok).toBe(true);
  });

  it('o suplementador não corrige o lançamento de outra pessoa', () => {
    expect(autorizar(daFazenda('ana', 'suplementador'), corrigir('carla', 'aberto'), FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'lancamento_de_outra_pessoa', acao: 'corrigir_lancamento', fazendaId: FAZENDA.id },
    });
  });

  it('com o mês fechado (fechamento de consumo entregue) quem lançou não corrige mais', () => {
    expect(autorizar(daFazenda('ana', 'suplementador'), corrigir('ana', 'fechado'), FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'mes_fechado', acao: 'corrigir_lancamento', fazendaId: FAZENDA.id },
    });
  });

  it.each(['admin', 'gerente'] as const)('%s corrige qualquer lançamento, mesmo com o mês fechado', (perfil) => {
    expect(autorizar(daFazenda('dani', perfil), corrigir('ana', 'fechado'), FAZENDA).ok).toBe(true);
  });

  it('só leitura não corrige nem o que for dele', () => {
    expect(autorizar(daFazenda('ana', 'leitura'), corrigir('ana', 'aberto'), FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'corrigir_lancamento', fazendaId: FAZENDA.id },
    });
  });
});

describe('D-336 · só o admin anula (o "apagar" vira anulação, D-709)', () => {
  it('o admin anula', () => {
    expect(autorizar(daFazenda('dani', 'admin'), ANULAR, FAZENDA).ok).toBe(true);
  });

  it.each(['gerente', 'capataz', 'suplementador', 'vaqueiro', 'leitura'] as const)('%s não anula', (perfil) => {
    expect(autorizar(daFazenda('ana', perfil), ANULAR, FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'anular_lancamento', fazendaId: FAZENDA.id },
    });
  });

  it('a linha "anular lançamento" da matriz tem só o admin', () => {
    expect(
      Object.entries(MATRIZ_PADRAO_DE_PERMISSOES.anular_lancamento)
        .filter(([, permissao]) => permissao !== 'nao_pode')
        .map(([papel]) => papel),
    ).toEqual(['admin']);
  });
});
