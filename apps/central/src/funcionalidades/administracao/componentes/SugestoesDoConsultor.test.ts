import { describe, expect, it } from 'vitest';
import { quemDecideASugestao } from './SugestoesDoConsultor.tsx';

describe('D-337 · D-1029 · a fazenda decide a sugestão do consultor', () => {
  it('só o admin e o gerente recebem os botões de aceitar e recusar', () => {
    expect(quemDecideASugestao('admin')).toBeNull();
    expect(quemDecideASugestao('gerente')).toBeNull();
    for (const papel of ['capataz', 'dono_cliente', 'consultor_responsavel', 'leitura']) {
      expect(quemDecideASugestao(papel)).toBe('Só o admin ou o gerente da fazenda decide a sugestão.');
    }
  });
});
