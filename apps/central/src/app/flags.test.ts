import { describe, expect, it } from 'vitest';
import { flags, lerFlags } from './flags';

const codigosDoApp = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('D-732 · ENG-017 · flags por bloco lidas só em app/flags.ts', () => {
  it('a flag do Bloco 2 (campo) vem desligada quando o ambiente não diz nada', () => {
    expect(lerFlags({})).toEqual({ blocoCampo: 'desligada', nucleo: 'desligada', centralCompleta: 'desligada' });
  });

  it('a flag do Bloco 2 (campo) só liga com o valor "ligada"', () => {
    expect(lerFlags({ VITE_FLAG_BLOCO_CAMPO: 'ligada' })).toEqual({
      blocoCampo: 'ligada',
      nucleo: 'desligada',
      centralCompleta: 'desligada',
    });
  });

  it.each(['true', '1', 'sim', 'LIGADA', ''])('a flag do Bloco 2 (campo) continua desligada com "%s"', (valor) => {
    expect(lerFlags({ VITE_FLAG_BLOCO_CAMPO: valor })).toEqual({
      blocoCampo: 'desligada',
      nucleo: 'desligada',
      centralCompleta: 'desligada',
    });
  });

  it('no ambiente de teste, sem variável, o campo está desligado', () => {
    expect(flags.blocoCampo).toBe('desligada');
  });

  it('D-910 · a flag do Núcleo só liga com o valor "ligada"', () => {
    expect(lerFlags({ VITE_FLAG_NUCLEO: 'ligada' })).toEqual({
      blocoCampo: 'desligada',
      nucleo: 'ligada',
      centralCompleta: 'desligada',
    });
    expect(lerFlags({ VITE_FLAG_NUCLEO: 'true' })).toEqual({
      blocoCampo: 'desligada',
      nucleo: 'desligada',
      centralCompleta: 'desligada',
    });
  });

  it('D-910 · no ambiente de teste, sem variável, o Núcleo está desligado', () => {
    expect(flags.nucleo).toBe('desligada');
  });

  it('a Central completa só liga com o valor "ligada" e vem desligada no ambiente de teste', () => {
    expect(lerFlags({ VITE_FLAG_CENTRAL_COMPLETA: 'ligada' }).centralCompleta).toBe('ligada');
    expect(lerFlags({ VITE_FLAG_CENTRAL_COMPLETA: 'true' }).centralCompleta).toBe('desligada');
    expect(flags.centralCompleta).toBe('desligada');
  });

  it('nenhum arquivo do app além de app/flags.ts lê VITE_FLAG_', () => {
    const leitoresDeFlag = Object.entries(codigosDoApp)
      .filter(([, codigo]) => codigo.includes('VITE_FLAG_'))
      .map(([caminho]) => caminho);
    expect(leitoresDeFlag).toEqual(['/src/app/flags.ts']);
  });

  it('só app/flags.ts, app/ambiente.ts e app/ambienteDoBuild.ts leem import.meta.env', () => {
    const leitoresDoAmbiente = Object.entries(codigosDoApp)
      .filter(([, codigo]) => codigo.includes('import.meta.env'))
      .map(([caminho]) => caminho);
    expect(leitoresDoAmbiente).toEqual(['/src/app/ambiente.ts', '/src/app/ambienteDoBuild.ts', '/src/app/flags.ts']);
  });
});
