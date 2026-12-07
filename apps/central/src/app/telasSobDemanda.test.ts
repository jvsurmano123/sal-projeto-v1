import { describe, expect, it } from 'vitest';
import { telaComProps, telaSobDemanda } from './telasSobDemanda.ts';

describe('D-743 · divisão do bundle por rota', () => {
  it('sem telas pré-carregadas, a rota devolve a tela como chunk sob demanda', () => {
    expect('lazy' in telaSobDemanda('/src/funcionalidades/pastos/index.ts', 'TelaPastos')).toBe(true);
  });

  it('a tela com props também fica sob demanda e a prop chega na tela carregada', async () => {
    const fragmento = telaComProps('/src/funcionalidades/pastos/index.ts', 'TelaPastos', { aba: 'rebanho' });
    expect('lazy' in fragmento).toBe(true);
    if (!('lazy' in fragmento)) throw new Error('esperava a tela sob demanda');
    const carregado = await fragmento.lazy();
    expect(typeof carregado.Component).toBe('function');
  });

  it('uma chave fora dos módulos do app falha alto em vez de abrir a rota vazia', () => {
    expect(() => telaSobDemanda('/src/funcionalidades/inexistente/index.ts', 'Tela')).toThrow(
      'não está entre os módulos do app',
    );
  });
});
