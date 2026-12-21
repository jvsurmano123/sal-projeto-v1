import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { z } from 'zod';
import { consultar } from '../campo/apoio';

const VISITA = '5eed0039-0000-4000-8000-000000000001';
const HOJE = "(now() AT TIME ZONE 'America/Cuiaba')::date";
const SPEC_DO_PR = 'despesaAteOExtrato.spec.ts';
const SPEC_DA_MAIN = 'qa706Main.prova.ts';
const SPEC_SEM_CHECAGEM = 'qa706SemChecagem.prova.ts';
const MOTIVO_DO_SKIP =
  'A visita concluída da semente caiu no mês anterior e a tela do consultor só oferece as visitas do mês.';
const MOTIVO_DA_FALHA = 'o banco não devolveu o dia da visita concluída da semente';
const LIMITE_DO_FILHO_MS = 90_000;
const LIMITE_DO_PROCESSO_MS = 240_000;

const EXECUCAO = z.object({
  status: z.string(),
  errors: z.array(z.object({ message: z.string().default(''), location: z.object({ line: z.number() }).optional() })),
});
const CASO = z.object({
  annotations: z.array(z.object({ type: z.string(), description: z.string().default('') })),
  results: z.array(EXECUCAO).length(1),
});
const RELATORIO = z.object({
  suites: z.array(z.object({ specs: z.array(z.object({ tests: z.array(CASO) })) })),
});

type Resultado = {
  readonly saida: number | null;
  readonly status: string;
  readonly erro: string;
  readonly linha: number | null;
  readonly skip: string;
};

const BANCO_DA_PROVA = { CENTRAL_BANCO_PROJETO: 'sal-ci-qa706', CENTRAL_BANCO_DESLOCAMENTO: '6000' };
const BANCO_DO_JOB = {
  CENTRAL_BANCO_PROJETO: process.env['CENTRAL_BANCO_PROJETO'],
  CENTRAL_BANCO_DESLOCAMENTO: process.env['CENTRAL_BANCO_DESLOCAMENTO'],
};
const LIMITE_DA_SAIDA = 64 * 1024 * 1024;

function banco(...argumentos: ReadonlyArray<string>): string {
  return execFileSync('pnpm', ['-s', ...argumentos], {
    cwd: join(process.cwd(), '..', '..'),
    encoding: 'utf8',
    env: { ...process.env, ...BANCO_DA_PROVA },
    maxBuffer: LIMITE_DA_SAIDA,
    stdio: 'pipe',
  });
}

function semear(): void {
  banco('banco:semear');
}

function enderecoDaApi(): Record<string, string> {
  const linhas = banco('banco:status', '-o', 'env').matchAll(/^(API_URL|ANON_KEY)="?([^"\n]+)"?$/gm);
  return Object.fromEntries([...linhas].map(([, nome = '', valor = '']) => [nome, valor]));
}

function distanciaDaVisita(): string {
  return consultar(`SELECT ${HOJE} - dia FROM central.visita WHERE id = '${VISITA}'`);
}

function lerResultado(relatorio: string, saida: number | null): Resultado {
  const { suites } = RELATORIO.parse(JSON.parse(readFileSync(relatorio, 'utf8')));
  const casos = suites.flatMap(({ specs }) => specs.flatMap(({ tests }) => tests));
  expect(casos, 'o filho precisa executar exatamente 1 teste').toHaveLength(1);
  const execucoes = casos.flatMap(({ results }) => results);
  const erros = execucoes.flatMap(({ errors }) => errors);
  return {
    saida,
    status: execucoes.map(({ status }) => status).join(),
    erro: erros.map(({ message }) => message).join('\n'),
    linha: erros.flatMap(({ location }) => (location === undefined ? [] : [location.line]))[0] ?? null,
    skip: casos
      .flatMap(({ annotations }) => annotations)
      .filter(({ type }) => type === 'skip')
      .map(({ description }) => description)
      .join(),
  };
}

function rodar(cenario: string, arquivo: string): Resultado {
  const relatorio = test.info().outputPath(`${arquivo}.json`);
  const argumentos = ['exec', 'playwright', 'test', '-c', 'playwright.qa706.config.ts', arquivo];
  const filho = spawnSync('pnpm', [...argumentos, `--timeout=${String(LIMITE_DO_FILHO_MS)}`, '--reporter=json'], {
    encoding: 'utf8',
    timeout: LIMITE_DO_PROCESSO_MS,
    env: {
      ...process.env,
      ...BANCO_DA_PROVA,
      ...enderecoDaApi(),
      CENTRAL_PORTA_DESENVOLVIMENTO: '5380',
      PLAYWRIGHT_JSON_OUTPUT_NAME: relatorio,
    },
  });
  const resultado = lerResultado(relatorio, filho.status);
  process.stdout.write(`[QA706] ${cenario} | ${arquivo} | ${JSON.stringify(resultado)}\n`);
  return resultado;
}

test.describe('QA #706 · prova independente', () => {
  test.beforeAll(() => {
    banco('banco:derrubar');
    banco('banco:subir');
    banco('banco:testar');
    Object.assign(process.env, BANCO_DA_PROVA);
    expect(Object.keys(enderecoDaApi()).sort()).toEqual(['ANON_KEY', 'API_URL']);
  });

  test.afterAll(() => {
    banco('banco:derrubar');
    Object.assign(process.env, BANCO_DO_JOB);
  });

  test.beforeEach(() => {
    semear();
    expect(distanciaDaVisita(), 'a semente grava a visita em hoje − 2').toBe('2');
  });

  test.afterEach(() => {
    semear();
    expect(distanciaDaVisita(), 'os dados voltaram ao estado da semente').toBe('2');
  });

  test('controle · sem virada, o spec da main passa neste ambiente', () => {
    expect(rodar('controle', SPEC_DA_MAIN)).toMatchObject({ saida: 0, status: 'passed' });
  });

  test('C2 · virada simulada: o spec da main falha por não achar o dia na lista Visita', () => {
    consultar(`UPDATE central.visita SET dia = dia - 1 WHERE id = '${VISITA}'`);
    expect(distanciaDaVisita()).toBe('3');
    const diaErrado = consultar(`SELECT to_char(${HOJE} - 2, 'DD/MM')`);
    const main = rodar('C2 virada', SPEC_DA_MAIN);
    expect(main.saida).toBe(1);
    expect(main.status).toBe('timedOut');
    expect(main.linha).toBe(46);
    expect(main.erro).toContain('locator.selectOption');
    expect(main.erro).toContain("getByLabel('Visita', { exact: true })");
    expect(main.erro).toContain('did not find some options');
    process.stdout.write(`[QA706] C2 virada | a main procurou o dia ${diaErrado}\n`);
  });

  test('C2 · virada simulada: o spec do PR passa', () => {
    consultar(`UPDATE central.visita SET dia = dia - 1 WHERE id = '${VISITA}'`);
    expect(distanciaDaVisita()).toBe('3');
    expect(rodar('C2 virada', SPEC_DO_PR)).toMatchObject({ saida: 0, status: 'passed', skip: '' });
  });

  test('C4 · visita no mês anterior: o spec do PR pula com o motivo declarado', () => {
    consultar(`UPDATE central.visita SET dia = date_trunc('month', ${HOJE})::date - 1 WHERE id = '${VISITA}'`);
    expect(rodar('C4 mês anterior', SPEC_DO_PR)).toMatchObject({ saida: 0, status: 'skipped', skip: MOTIVO_DO_SKIP });
  });

  test('C7 · visita ausente: o spec do PR falha na checagem e, sem ela, haveria verde falso', () => {
    consultar(`SET session_replication_role = replica; DELETE FROM central.visita WHERE id = '${VISITA}'`);
    expect(consultar(`SELECT count(*) FROM central.visita WHERE id = '${VISITA}'`)).toBe('0');
    const pr = rodar('C7 visita ausente', SPEC_DO_PR);
    expect(pr).toMatchObject({ saida: 1, status: 'failed', linha: 25, skip: '' });
    expect(pr.erro).toContain(MOTIVO_DA_FALHA);
    expect(rodar('C7 sem a checagem', SPEC_SEM_CHECAGEM)).toMatchObject({ saida: 0, status: 'skipped' });
  });
});
