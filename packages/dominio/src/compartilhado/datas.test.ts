import { afterEach, describe, expect, it, vi } from 'vitest';
import { diaDeTeste, fusoDeTeste, instanteDeTeste } from '../testes/index.ts';
import { ErroInterno } from './erroInterno.ts';
import { criarDiaDaFazenda, criarFuso, contarDiasEntre, ehDepoisDe, paraDiaDaFazenda, paraInstante } from './datas.ts';

const CUIABA = fusoDeTeste('America/Cuiaba');
const SAO_PAULO = fusoDeTeste('America/Sao_Paulo');
const UTC = fusoDeTeste('UTC');

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('D-730 · D-710 · paraDiaDaFazenda usa o fuso da fazenda, nunca o do aparelho', () => {
  it('28/11/2026 23:30 em Cuiabá é dia 28/11, mesmo com o aparelho em UTC (onde já seria 29/11)', () => {
    vi.stubEnv('TZ', 'UTC');
    const instante = instanteDeTeste('2026-11-29T03:30:00Z');

    expect(paraDiaDaFazenda(instante, CUIABA)).toBe('2026-11-28');
    expect(paraDiaDaFazenda(instante, UTC)).toBe('2026-11-29');
  });

  it.each(['UTC', 'Asia/Tokyo', 'America/Cuiaba', 'Pacific/Kiritimati'])(
    'dá o mesmo dia com o aparelho no fuso %s',
    (fusoDoAparelho) => {
      vi.stubEnv('TZ', fusoDoAparelho);

      expect(paraDiaDaFazenda(instanteDeTeste('2026-11-29T03:30:00Z'), CUIABA)).toBe('2026-11-28');
    },
  );

  it('às 21h01 em São Paulo ainda é o mesmo dia, embora em UTC já seja o dia seguinte', () => {
    expect(paraDiaDaFazenda(instanteDeTeste('2026-12-02T00:01:00Z'), SAO_PAULO)).toBe('2026-12-01');
  });

  it('meia-noite em Cuiabá já é o dia novo', () => {
    expect(paraDiaDaFazenda(instanteDeTeste('2026-11-29T04:00:00Z'), CUIABA)).toBe('2026-11-29');
    expect(paraDiaDaFazenda(instanteDeTeste('2026-11-29T03:59:59.999Z'), CUIABA)).toBe('2026-11-28');
  });

  it('virada de mês: 30/11 23:30 em Cuiabá continua em novembro', () => {
    expect(paraDiaDaFazenda(instanteDeTeste('2026-12-01T03:30:00Z'), CUIABA)).toBe('2026-11-30');
  });

  it('virada de ano: 31/12/2026 23:30 em Cuiabá continua em 2026', () => {
    expect(paraDiaDaFazenda(instanteDeTeste('2027-01-01T03:30:00Z'), CUIABA)).toBe('2026-12-31');
  });

  it('fuso adiantado em relação a UTC também é respeitado', () => {
    expect(paraDiaDaFazenda(instanteDeTeste('2026-12-31T15:30:00Z'), fusoDeTeste('Asia/Tokyo'))).toBe('2027-01-01');
  });

  it('respeita o horário de verão histórico do fuso da fazenda (Cuiabá, novembro de 2018)', () => {
    expect(paraDiaDaFazenda(instanteDeTeste('2018-11-04T03:30:00Z'), CUIABA)).toBe('2018-11-03');
    expect(paraDiaDaFazenda(instanteDeTeste('2018-11-05T03:30:00Z'), CUIABA)).toBe('2018-11-05');
  });
});

describe('D-730 · comparação entre dias da fazenda', () => {
  it('ehDepoisDe só é verdadeiro quando o dia vem depois da referência', () => {
    expect(ehDepoisDe(diaDeTeste('2026-12-02'), diaDeTeste('2026-12-01'))).toBe(true);
    expect(ehDepoisDe(diaDeTeste('2026-12-01'), diaDeTeste('2026-12-01'))).toBe(false);
    expect(ehDepoisDe(diaDeTeste('2026-11-30'), diaDeTeste('2026-12-01'))).toBe(false);
  });

  it('ehDepoisDe na virada de mês', () => {
    expect(ehDepoisDe(diaDeTeste('2026-12-01'), diaDeTeste('2026-11-30'))).toBe(true);
    expect(ehDepoisDe(diaDeTeste('2026-11-30'), diaDeTeste('2026-12-01'))).toBe(false);
  });

  it('ehDepoisDe na virada de ano', () => {
    expect(ehDepoisDe(diaDeTeste('2027-01-01'), diaDeTeste('2026-12-31'))).toBe(true);
    expect(ehDepoisDe(diaDeTeste('2026-12-31'), diaDeTeste('2027-01-01'))).toBe(false);
  });

  it.each([
    { caso: 'o mesmo dia', inicio: '2026-12-01', fim: '2026-12-01', dias: 0 },
    { caso: 'o dia seguinte', inicio: '2026-12-01', fim: '2026-12-02', dias: 1 },
    { caso: 'a virada de mês de 31 dias', inicio: '2026-10-31', fim: '2026-11-01', dias: 1 },
    { caso: 'a virada de fevereiro comum', inicio: '2026-02-28', fim: '2026-03-01', dias: 1 },
    { caso: 'a virada de fevereiro bissexto', inicio: '2028-02-28', fim: '2028-03-01', dias: 2 },
    { caso: 'a virada de ano', inicio: '2026-12-31', fim: '2027-01-01', dias: 1 },
    { caso: 'um ano inteiro', inicio: '2026-01-01', fim: '2027-01-01', dias: 365 },
    { caso: 'um ano bissexto inteiro', inicio: '2028-01-01', fim: '2029-01-01', dias: 366 },
    { caso: 'o dia anterior, com sinal negativo', inicio: '2027-01-01', fim: '2026-12-31', dias: -1 },
  ])('contarDiasEntre conta $caso', ({ inicio, fim, dias }) => {
    expect(contarDiasEntre(diaDeTeste(inicio), diaDeTeste(fim))).toBe(dias);
  });

  it('contarDiasEntre não muda com o horário de verão do aparelho', () => {
    vi.stubEnv('TZ', 'America/Sao_Paulo');

    expect(contarDiasEntre(diaDeTeste('2018-11-03'), diaDeTeste('2018-11-05'))).toBe(2);
  });
});

describe('D-730 · criarDiaDaFazenda valida a data sem hora', () => {
  it('aceita um dia de calendário no formato AAAA-MM-DD', () => {
    expect(criarDiaDaFazenda('2026-11-28')).toEqual({ ok: true, valor: '2026-11-28' });
    expect(criarDiaDaFazenda('2028-02-29')).toEqual({ ok: true, valor: '2028-02-29' });
  });

  it.each([
    ['29 de fevereiro em ano comum', '2026-02-29'],
    ['dia 31 em mês de 30 dias', '2026-11-31'],
    ['mês 13', '2026-13-01'],
    ['dia zero', '2026-11-00'],
    ['formato brasileiro', '28/11/2026'],
    ['data com hora', '2026-11-28T23:30:00Z'],
    ['ano com menos de quatro dígitos', '999-11-28'],
    ['ano antes de 1000', '0999-11-28'],
    ['texto vazio', ''],
  ])('recusa %s', (_caso, informado) => {
    expect(criarDiaDaFazenda(informado)).toEqual({
      ok: false,
      erro: { codigo: 'dia_da_fazenda_invalido', informado },
    });
  });
});

describe('D-710 · criarFuso aceita só fuso IANA conhecido', () => {
  it('aceita o fuso cadastrado da fazenda', () => {
    expect(criarFuso('America/Cuiaba')).toEqual({ ok: true, valor: 'America/Cuiaba' });
    expect(criarFuso('UTC')).toEqual({ ok: true, valor: 'UTC' });
  });

  it('guarda o nome canônico, para dois fusos do mesmo lugar serem iguais', () => {
    expect(criarFuso('america/cuiaba')).toEqual({ ok: true, valor: 'America/Cuiaba' });
  });

  it.each([
    ['fuso inexistente', 'America/Atlantida'],
    ['deslocamento fixo em vez de fuso', '-04:00'],
    ['sigla', 'BRT'],
    ['texto vazio', ''],
  ])('recusa %s', (_caso, informado) => {
    expect(criarFuso(informado)).toEqual({ ok: false, erro: { codigo: 'fuso_invalido', informado } });
  });
});

describe('D-710 · paraInstante guarda o instante técnico em UTC', () => {
  it('guarda os milissegundos desde 1970 em UTC', () => {
    expect(paraInstante(Date.UTC(2026, 10, 29, 3, 30))).toBe(Date.UTC(2026, 10, 29, 3, 30));
  });

  it.each([
    ['NaN', Number.NaN],
    ['infinito', Number.POSITIVE_INFINITY],
    ['fração de milissegundo', 1.5],
    ['antes do ano 1000', Date.UTC(999, 11, 31)],
    ['depois do ano 9999', Date.UTC(10000, 0, 1)],
  ])('trata %s como defeito de programação (ErroInterno)', (_caso, milissegundos) => {
    expect(() => paraInstante(milissegundos)).toThrow(ErroInterno);
  });
});
