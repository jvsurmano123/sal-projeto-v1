import { describe, expect, it, vi } from 'vitest';
import { umaChamadaPorVez } from './umaChamadaPorVez';

describe('D-740 · T-004 · ligar o app autenticador não cria dois fatores quando a tela pede duas vezes ao mesmo tempo', () => {
  it('chamadas simultâneas recebem a mesma resposta de uma única chamada', async () => {
    const chamada = vi.fn(() => Promise.resolve('fator-1'));
    const iniciar = umaChamadaPorVez(chamada);

    const respostas = await Promise.all([iniciar(), iniciar()]);

    expect(respostas).toEqual(['fator-1', 'fator-1']);
    expect(chamada).toHaveBeenCalledTimes(1);
  });

  it('depois que a chamada termina, a próxima chama de novo', async () => {
    const chamada = vi.fn(() => Promise.resolve('fator'));
    const iniciar = umaChamadaPorVez(chamada);

    await iniciar();
    await iniciar();

    expect(chamada).toHaveBeenCalledTimes(2);
  });

  it('depois de uma falha, a próxima chama de novo', async () => {
    const chamada = vi.fn().mockRejectedValueOnce(new Error('rede')).mockResolvedValueOnce('fator');
    const iniciar = umaChamadaPorVez(chamada);

    await expect(iniciar()).rejects.toThrow('rede');

    expect(await iniciar()).toBe('fator');
  });
});
