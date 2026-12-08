import { describe, expect, it } from 'vitest';
import { instanteDeTeste } from '@central/dominio/testes';
import { verificarContratoDoMedidorDeUso } from './contratoDoMedidorDeUso.ts';
import { criarRelogioEmMemoria } from './emMemoria.ts';
import { criarMedidorDeUsoEmMemoria, type ServicoEmMemoria } from './medidorEmMemoria.ts';

const SERVICOS: ReadonlyArray<ServicoEmMemoria> = [
  {
    servico: 'email',
    ligado: true,
    tipoDeLimite: 'quantidade_por_dia',
    limite: 200,
    limitePorPessoa: null,
    somenteNoCliente: false,
  },
  {
    servico: 'ia',
    ligado: false,
    tipoDeLimite: 'reais_por_mes',
    limite: 60,
    limitePorPessoa: 20,
    somenteNoCliente: false,
  },
  {
    servico: 'sentry',
    ligado: true,
    tipoDeLimite: 'quantidade_por_mes',
    limite: 5000,
    limitePorPessoa: null,
    somenteNoCliente: true,
  },
];

function medidor() {
  return criarMedidorDeUsoEmMemoria({
    servicos: SERVICOS,
    relogio: criarRelogioEmMemoria(instanteDeTeste('2026-12-08T12:00:00Z')),
  });
}

function medidorComIa() {
  return criarMedidorDeUsoEmMemoria({
    servicos: SERVICOS.map((servico) => (servico.servico === 'ia' ? { ...servico, ligado: true } : servico)),
    relogio: criarRelogioEmMemoria(instanteDeTeste('2026-12-08T12:00:00Z')),
  });
}

describe('D-1000 · medidor de uso com o adaptador em memória', () => {
  it('cumpre o contrato da porta do medidor', async () => {
    await verificarContratoDoMedidorDeUso(() => medidor());
  });

  it('a cota por pessoa barra um e libera o outro', async () => {
    const uso = medidorComIa();

    expect((await uso.reservar({ servico: 'ia', quantidadeOuCusto: 15, pessoaId: 'pessoa-a' })).ok).toBe(true);
    expect(await uso.reservar({ servico: 'ia', quantidadeOuCusto: 10, pessoaId: 'pessoa-a' })).toEqual({
      ok: true,
      valor: { liberado: false, motivo: 'limite_da_pessoa' },
    });
    expect((await uso.reservar({ servico: 'ia', quantidadeOuCusto: 15, pessoaId: 'pessoa-b' })).ok).toBe(true);
  });

  it('o dia e o mês vêm do relógio, não do calendário do aparelho', async () => {
    const uso = medidor();
    const primeira = await uso.reservar({ servico: 'email', quantidadeOuCusto: 200 });

    expect(primeira.ok).toBe(true);
    expect(uso.consumos).toEqual([expect.objectContaining({ servico: 'email', dia: '2026-12-08', mes: '2026-12' })]);
  });
});
