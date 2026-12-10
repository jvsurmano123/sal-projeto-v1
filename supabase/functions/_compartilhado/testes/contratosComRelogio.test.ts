import assert from 'node:assert/strict';

const ADAPTADORES = new URL('../adaptadores/', import.meta.url);
const ANO_FIXO = /\b20\d{2}-\d{2}-\d{2}\b/;
const USA_O_MOTOR = /comporMotorDeDerivados\s*\(/;
const RELOGIO_INJETADO = /\brelogio\b/i;

Deno.test('ENG-109 · contrato com data fixa ou motor injeta o relógio', async () => {
  const arquivos: string[] = [];
  for await (const entrada of Deno.readDir(ADAPTADORES)) {
    if (entrada.isFile && entrada.name.endsWith('.contrato.ts')) arquivos.push(entrada.name);
  }

  const semRelogio: string[] = [];
  for (const arquivo of arquivos.sort()) {
    const texto = await Deno.readTextFile(new URL(arquivo, ADAPTADORES));
    if ((ANO_FIXO.test(texto) || USA_O_MOTOR.test(texto)) && !RELOGIO_INJETADO.test(texto)) {
      semRelogio.push(arquivo);
    }
  }

  assert.deepEqual(semRelogio, [], `Contratos com data fixa ou motor sem relógio injetado: ${semRelogio.join(', ')}`);
});
