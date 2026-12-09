import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lerVariavel, validarAmbienteDoBuild } from '../../scripts/verificar-ambiente-do-build.mjs';

describe('D-997 · o VITE_AMBIENTE do build da Vercel', () => {
  it('lê o valor com e sem aspas e a última ocorrência', () => {
    expect(lerVariavel('VITE_AMBIENTE=homologacao\n', 'VITE_AMBIENTE')).toBe('homologacao');
    expect(lerVariavel('VITE_AMBIENTE="producao"\n', 'VITE_AMBIENTE')).toBe('producao');
    expect(lerVariavel("VITE_AMBIENTE='homologacao'\n", 'VITE_AMBIENTE')).toBe('homologacao');
    expect(lerVariavel('VITE_AMBIENTE=producao\nVITE_AMBIENTE=homologacao\n', 'VITE_AMBIENTE')).toBe('homologacao');
    expect(lerVariavel('OUTRA=1\n', 'VITE_AMBIENTE')).toBeUndefined();
  });

  it('aceita o ambiente certo e recusa o errado ou ausente', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'ambiente-do-build-'));
    const certo = join(pasta, 'certo.env');
    const errado = join(pasta, 'errado.env');
    writeFileSync(certo, 'VITE_AMBIENTE="homologacao"\n');
    writeFileSync(errado, 'VITE_AMBIENTE=producao\n');

    expect(validarAmbienteDoBuild(certo, 'homologacao')).toEqual({ ok: true, valor: 'homologacao' });
    expect(validarAmbienteDoBuild(errado, 'homologacao').ok).toBe(false);
    expect(validarAmbienteDoBuild(join(pasta, 'nao-existe.env'), 'homologacao').ok).toBe(false);

    rmSync(pasta, { recursive: true, force: true });
  });
});
