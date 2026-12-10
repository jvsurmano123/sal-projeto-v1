import { describe, expect, it } from 'vitest';
import { ehMotivoDeRecusa } from './reservaDeConsumo.ts';
import { ehServicoExterno, SERVICOS_EXTERNOS } from './servicoExterno.ts';

describe('D-996 · serviços externos medidos pela Central', () => {
  it('reconhece os nove serviços do plano técnico e nada além deles', () => {
    expect(SERVICOS_EXTERNOS.every(ehServicoExterno)).toBe(true);
    expect(ehServicoExterno('fax')).toBe(false);
    expect(ehServicoExterno('')).toBe(false);
    expect(ehServicoExterno('Email')).toBe(false);
  });
});

describe('D-1000 · recusa de consumo traz o limite que barrou', () => {
  it('reconhece os cinco motivos e recusa motivo inventado', () => {
    expect(
      ['servico_desligado', 'limite_diario', 'limite_mensal', 'limite_de_custo', 'limite_da_pessoa'].every(
        ehMotivoDeRecusa,
      ),
    ).toBe(true);
    expect(ehMotivoDeRecusa('sem_saldo')).toBe(false);
  });
});
