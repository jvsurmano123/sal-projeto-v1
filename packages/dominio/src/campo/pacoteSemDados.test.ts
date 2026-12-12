import { describe, expect, it } from 'vitest';
import { pacoteDoCampoDeTeste } from '../testes/index.ts';
import { modulosDoCampo } from './modulosDoCampo.ts';
import { pacoteBaixado, pacoteSemDados } from './pacoteSemDados.ts';

const CONSULTOR = {
  id: 'c1',
  vinculos: [{ papel: 'consultor_responsavel' as const, fazendaId: 'f1' }],
  equipeMaxima: [],
};

describe('E1 · D-948 · visita numa fazenda que o celular ainda não baixou', () => {
  it('o pacote sem dados guarda só a fazenda e fica marcado como não baixado', () => {
    const pacote = pacoteSemDados('f1', 'Boa Esperança', 'America/Cuiaba');
    expect(pacote).toMatchObject({
      fazendaId: 'f1',
      nome: 'Boa Esperança',
      fuso: 'America/Cuiaba',
      lotes: [],
      eventos: [],
    });
    expect(pacoteBaixado(pacote)).toBe(false);
    expect(pacoteBaixado(pacoteDoCampoDeTeste())).toBe(true);
  });

  it('sem retiros baixados, o consultor ainda vê a visita', () => {
    expect(modulosDoCampo(CONSULTOR, 'f1', [])).toEqual(['visita']);
  });
});
