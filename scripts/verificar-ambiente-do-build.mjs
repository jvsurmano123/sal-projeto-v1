import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function lerVariavel(conteudo, nome) {
  const linha = conteudo
    .split(/\r?\n/)
    .map((texto) => texto.trim())
    .filter((texto) => texto.startsWith(`${nome}=`))
    .at(-1);
  if (linha === undefined) return undefined;
  return linha
    .slice(nome.length + 1)
    .trim()
    .replace(/^['"]|['"]$/g, '');
}

export function validarAmbienteDoBuild(caminho, esperado) {
  let conteudo;
  try {
    conteudo = readFileSync(caminho, 'utf8');
  } catch {
    return { ok: false, erro: `não encontrei ${caminho}.` };
  }
  const valor = lerVariavel(conteudo, 'VITE_AMBIENTE');
  if (valor !== esperado) {
    return {
      ok: false,
      erro: `${caminho} tem VITE_AMBIENTE=${valor ?? '(ausente)'}; o esperado é ${esperado} (D-997).`,
    };
  }
  return { ok: true, valor };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const caminho = process.argv[2] ?? 'apps/central/.vercel/.env.production.local';
  const esperado = process.argv[3] ?? 'homologacao';
  const resultado = validarAmbienteDoBuild(caminho, esperado);
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    process.exit(1);
  }
  console.log(`ok: ${caminho} tem VITE_AMBIENTE=${esperado} (D-997)`);
}
