import { describe, expect, it } from 'vitest';
import { textoDaFalha } from './useEnvio';

describe('textoDaFalha', () => {
  it('D-829 · nome repetido diz o que fazer, em vez de conflito de versão', () => {
    const texto = textoDaFalha({ codigo: 'recusado', motivo: 'nome_repetido' });
    expect(texto).toContain('Já existe um item ativo com esse nome');
    expect(texto).toContain('Escolha outro nome');
    expect(texto).not.toContain('versão');
  });
});
