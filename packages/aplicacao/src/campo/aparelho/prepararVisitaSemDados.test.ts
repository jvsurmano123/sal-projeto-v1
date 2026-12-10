import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { criarCofreDoCampoEmMemoria } from '../../testes/index.ts';
import { criarPrepararVisitaSemDados } from './prepararVisitaSemDados.ts';

const FAZENDA = { fazendaId: 'f-nova', nome: 'Boa Esperança', fuso: 'America/Cuiaba' };

describe('E1 · abrir a visita numa fazenda que o celular não baixou', () => {
  it('guarda um pacote sem dados para a visita funcionar sem sinal', async () => {
    const cofre = criarCofreDoCampoEmMemoria();
    await criarPrepararVisitaSemDados({ cofre })(FAZENDA);
    expect(await cofre.lerPacote('f-nova')).toMatchObject({ nome: 'Boa Esperança', geradoEm: '', lotes: [] });
  });

  it('nunca troca um pacote já baixado pelo vazio', async () => {
    const cofre = criarCofreDoCampoEmMemoria();
    const baixado = pacoteDoCampoDeTeste({ fazendaId: 'f-nova' });
    await cofre.guardarPacote(baixado);
    await criarPrepararVisitaSemDados({ cofre })(FAZENDA);
    expect(await cofre.lerPacote('f-nova')).toEqual(baixado);
  });
});
