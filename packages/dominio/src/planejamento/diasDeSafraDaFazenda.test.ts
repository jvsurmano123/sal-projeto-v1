import { describe, expect, it } from 'vitest';
import { criarDias, type Dias } from '../compartilhado/dias.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { hectaresDeTeste } from '../testes/index.ts';
import { diasDeSafraDaFazenda } from './diasDeSafraDaFazenda.ts';

function dias(quantidade: number): Dias {
  const criados = criarDias(quantidade);
  if (!criados.ok) {
    throw new ErroInterno(`dias inválidos no teste: ${String(quantidade)}`);
  }
  return criados.valor;
}

describe('spec 0006 F-01 · D-911 · diasDeSafraDaFazenda: dias de safra da forrageira com mais área efetiva', () => {
  it('fazenda de uma forrageira usa os dias de safra dela', () => {
    expect(
      diasDeSafraDaFazenda([
        { diasDeSafra: dias(150), areaEfetiva: hectaresDeTeste(5.994) },
        { diasDeSafra: dias(150), areaEfetiva: hectaresDeTeste(6.327) },
      ]),
    ).toBe(150);
  });

  it('com forrageiras diferentes, vence a que soma mais área efetiva', () => {
    expect(
      diasDeSafraDaFazenda([
        { diasDeSafra: dias(150), areaEfetiva: hectaresDeTeste(20) },
        { diasDeSafra: dias(180), areaEfetiva: hectaresDeTeste(15) },
        { diasDeSafra: dias(180), areaEfetiva: hectaresDeTeste(10) },
      ]),
    ).toBe(180);
  });

  it('no empate de área, fica a forrageira que aparece primeiro', () => {
    expect(
      diasDeSafraDaFazenda([
        { diasDeSafra: dias(180), areaEfetiva: hectaresDeTeste(10) },
        { diasDeSafra: dias(150), areaEfetiva: hectaresDeTeste(10) },
      ]),
    ).toBe(180);
  });

  it('fazenda sem pasto calculado não tem dias de safra', () => {
    expect(diasDeSafraDaFazenda([])).toBeNull();
  });
});
