import assert from 'node:assert/strict';

const SEM_USUARIO_LOGADO = [
  'abrir-entrega',
  'aceitar-convite',
  'primeiro-acesso',
  'distribuir-avisos',
  'recalcular-derivados',
];
const PASSA_PELO_MANIPULADOR = /\bservirFuncao\(|\bcriarManipulador\(|\bcriarManipuladorDoMcp\(/;

async function funcoes(): Promise<ReadonlyArray<string>> {
  const nomes: string[] = [];
  for await (const entrada of Deno.readDir(new URL('..', import.meta.url))) {
    if (!entrada.isDirectory || entrada.name.startsWith('_')) continue;
    try {
      await Deno.stat(new URL(`../${entrada.name}/index.ts`, import.meta.url));
      nomes.push(entrada.name);
    } catch {
      continue;
    }
  }
  return nomes.sort();
}

Deno.test('D-942 · D-986 · toda função com usuário passa pelo manipulador que recusa pessoa desativada', async () => {
  const todas = await funcoes();
  assert.ok(todas.includes('gerir-equipe-maxima'));
  const foraDoManipulador: string[] = [];
  for (const nome of todas) {
    if (SEM_USUARIO_LOGADO.includes(nome)) continue;
    const fonte = await Deno.readTextFile(new URL(`../${nome}/index.ts`, import.meta.url));
    if (!PASSA_PELO_MANIPULADOR.test(fonte)) foraDoManipulador.push(nome);
  }
  assert.deepEqual(foraDoManipulador, []);
});
