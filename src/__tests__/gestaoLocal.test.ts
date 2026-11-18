/**
 * Funções do fallback offline das telas de gestão (`src/lib/gestaoLocal.ts`):
 * escopo do capataz, inner join de pastos, `diaSeguinte` e janela de datas.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, CAPATAZ_A } from './helpers/bancoLocalDeTeste';
import { gravarPacote, escopoDe, lerMeta, type MetaEscopo } from '@/lib/bancoLocal';
import {
  diaSeguinte,
  inicioJanelaLocal,
  lerPastosComRetiro,
  lerRetirosLocais,
  retirosDoCapataz,
  avisoJanelaOffline,
  DIAS_JANELA_PACOTE,
} from '@/lib/gestaoLocal';

const R1 = `${FAZENDA_A}:retiro-1`;
const R2 = `${FAZENDA_A}:retiro-2`;
const DIA_MS = 24 * 60 * 60 * 1000;

describe('diaSeguinte', () => {
  it.each([
    ['2026-12-31', '2027-01-01'], // virada de ano
    ['2026-02-28', '2026-03-01'], // fevereiro de ano comum
    ['2028-02-28', '2028-02-29'], // ano bissexto
    ['2028-02-29', '2028-03-01'],
    ['2026-03-31', '2026-04-01'], // virada de mês de 31 dias
    ['2026-04-30', '2026-05-01'], // virada de mês de 30 dias
    ['2026-11-10', '2026-11-11'], // dia comum
  ])('%s -> %s', (dia, esperado) => {
    expect(diaSeguinte(dia)).toBe(esperado);
  });
});

describe('inicioJanelaLocal', () => {
  const ultimoPacoteEm = new Date('2026-11-10T12:00:00Z').getTime();
  function meta(janelas: Record<string, string>): MetaEscopo {
    return { ultimoPacoteEm, janelas } as MetaEscopo;
  }

  it('sem meta devolve null', () => {
    expect(inicioJanelaLocal(undefined, 'distribuicoes')).toBeNull();
  });

  it('usa a janela que o servidor mandou (só a data)', () => {
    const m = meta({ distribuicoes_desde: '2026-01-01T03:00:00.000Z' });
    expect(inicioJanelaLocal(m, 'distribuicoes')).toBe('2026-01-01');
  });

  it('a janela de um conjunto não vale para outro', () => {
    const m = meta({ distribuicoes_desde: '2026-01-01T00:00:00Z' });
    const esperado = new Date(ultimoPacoteEm - DIAS_JANELA_PACOTE.mortes * DIA_MS).toISOString().slice(0, 10);
    expect(inicioJanelaLocal(m, 'mortes')).toBe(esperado);
  });

  it('sem janela cai no fallback: ultimoPacoteEm - 60 dias (distribuições)', () => {
    expect(inicioJanelaLocal(meta({}), 'distribuicoes')).toBe('2026-09-11');
  });

  it('janela curta demais (menos de 10 caracteres) é ignorada', () => {
    expect(inicioJanelaLocal(meta({ distribuicoes_desde: '2026-01' }), 'distribuicoes')).toBe('2026-09-11');
  });

  it('fallback de cada conjunto usa os seus dias', () => {
    for (const conjunto of ['distribuicoes', 'transferencias', 'mortes', 'nascimentos'] as const) {
      const esperado = new Date(ultimoPacoteEm - DIAS_JANELA_PACOTE[conjunto] * DIA_MS).toISOString().slice(0, 10);
      expect(inicioJanelaLocal(meta({}), conjunto)).toBe(esperado);
    }
  });

  it('o aviso padrão cita os dias da janela', () => {
    expect(avisoJanelaOffline('distribuicoes')).toContain('60 dias');
    expect(avisoJanelaOffline('transferencias')).toContain('90 dias');
  });
});

describe('retirosDoCapataz', () => {
  it('capataz com retiros devolve o conjunto deles', () => {
    expect(retirosDoCapataz({ role: 'foreman', retiro_ids: [R1] })).toEqual(new Set([R1]));
  });
  it('admin vê todos (null), mesmo com retiro_ids preenchido', () => {
    expect(retirosDoCapataz({ role: 'admin', retiro_ids: [R1] })).toBeNull();
  });
});

describe('leituras locais com perfil de capataz', () => {
  beforeEach(() => usarBancoLocalDeTeste());

  async function gravar(conjuntos: Parameters<typeof criarPacoteFalso>[0] = {}) {
    await gravarPacote(
      criarPacoteFalso({ userId: CAPATAZ_A, role: 'foreman', retiroIds: [R1], ...conjuntos }),
      { farmId: FAZENDA_A, userId: CAPATAZ_A },
    );
    return escopoDe(FAZENDA_A, CAPATAZ_A);
  }

  it('capataz do retiro-1: pastos e retiros só do retiro-1; admin vê os dois retiros', async () => {
    const escopo = await gravar();
    const capataz = { farm_id: FAZENDA_A, role: 'foreman' as const, retiro_ids: [R1] };

    const pastos = await lerPastosComRetiro(escopo, capataz);
    expect(pastos.map((p) => p.name)).toEqual(['Pasto 1', 'Pasto 2']);
    expect(pastos.every((p) => p.retiro_id === R1 && p.retiros.id === R1)).toBe(true);
    expect((await lerRetirosLocais(escopo, capataz)).map((r) => r.id)).toEqual([R1]);

    const admin = { farm_id: FAZENDA_A, role: 'admin' as const };
    expect((await lerPastosComRetiro(escopo, admin)).map((p) => p.name)).toEqual(['Pasto 1', 'Pasto 2', 'Pasto 10']);
    expect((await lerRetirosLocais(escopo, admin)).map((r) => r.id).sort()).toEqual([R1, R2]);
  });

  it('pasto cujo retiro_id não existe na tabela retiros fica de fora (inner join)', async () => {
    const escopo = await gravar({
      conjuntos: {
        pastures: [
          { id: `${FAZENDA_A}:pasto-1`, retiro_id: R1, name: 'Pasto 1', geometry: null, capacity: 100 },
          { id: `${FAZENDA_A}:pasto-orfao`, retiro_id: `${FAZENDA_A}:retiro-inexistente`, name: 'Pasto Órfão', geometry: null, capacity: 10 },
        ],
      },
    });
    const admin = { farm_id: FAZENDA_A, role: 'admin' as const };
    expect((await lerPastosComRetiro(escopo, admin)).map((p) => p.name)).toEqual(['Pasto 1']);
    const capataz = { farm_id: FAZENDA_A, role: 'foreman' as const, retiro_ids: [R1] };
    expect((await lerPastosComRetiro(escopo, capataz)).map((p) => p.name)).toEqual(['Pasto 1']);
  });

  it('janela do servidor gravada no pacote chega à meta e vence o fallback', async () => {
    const escopo = await gravar();
    const meta = await lerMeta(escopo);
    expect(inicioJanelaLocal(meta, 'distribuicoes')).toBe(
      new Date(meta!.ultimoPacoteEm - 60 * DIA_MS).toISOString().slice(0, 10),
    );
    const pacote = criarPacoteFalso({ userId: CAPATAZ_A, role: 'foreman', retiroIds: [R1] });
    pacote.janelas = { distribuicoes_desde: '2026-01-01T00:00:00Z' };
    await gravarPacote(pacote, { farmId: FAZENDA_A, userId: CAPATAZ_A });
    expect(inicioJanelaLocal(await lerMeta(escopo), 'distribuicoes')).toBe('2026-01-01');
  });
});
