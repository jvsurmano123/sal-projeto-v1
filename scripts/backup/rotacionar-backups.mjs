import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DIARIAS = 30;
export const MENSAIS = 12;
export const MARCA_DE_COPIA_COMPLETA = 'STORAGE_COMPLETO';
export const NOME_DA_COPIA = /^(\d{4})-(\d{2})-(\d{2})$/;

export function ehNomeDeCopia(nome) {
  const partes = NOME_DA_COPIA.exec(nome);
  if (!partes) return false;
  const [ano, mes, dia] = partes.slice(1).map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

export function escolherCopias(nomes, { diarias = DIARIAS, mensais = MENSAIS, completas = [] } = {}) {
  const copias = [...new Set(nomes.filter(ehNomeDeCopia))].sort().reverse();
  const ignoradas = nomes.filter((nome) => !ehNomeDeCopia(nome));
  const escolhidasDiarias = copias.slice(0, diarias);
  const ehCompleta = new Set(completas);
  const primeiraDoMes = new Map();
  for (const nome of copias) {
    const mes = nome.slice(0, 7);
    const atual = primeiraDoMes.get(mes);
    if (atual === undefined || ehCompleta.has(nome) || !ehCompleta.has(atual)) primeiraDoMes.set(mes, nome);
  }
  const escolhidasMensais = [...primeiraDoMes.values()].sort().reverse().slice(0, mensais);
  const manter = new Set([...escolhidasDiarias, ...escolhidasMensais]);
  return {
    diarias: escolhidasDiarias,
    mensais: escolhidasMensais,
    manter: [...manter].sort().reverse(),
    apagar: copias.filter((nome) => !manter.has(nome)),
    ignoradas,
  };
}

export function rotacionarPasta(pasta, { apagar = false } = {}) {
  const nomes = readdirSync(pasta, { withFileTypes: true })
    .filter((entrada) => entrada.isDirectory())
    .map((entrada) => entrada.name);
  const completas = nomes.filter((nome) => existsSync(join(pasta, nome, MARCA_DE_COPIA_COMPLETA)));
  const escolha = escolherCopias(nomes, { completas });
  if (apagar) {
    for (const nome of escolha.apagar) rmSync(join(pasta, nome), { recursive: true, force: true });
  }
  return escolha;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argumentos = process.argv.slice(2);
  const pasta = argumentos.find((argumento) => !argumento.startsWith('--'));
  if (!pasta) {
    console.error('uso: node rotacionar-backups.mjs <pasta-dos-backups> [--apagar]');
    process.exit(2);
  }
  const apagar = argumentos.includes('--apagar');
  const escolha = rotacionarPasta(resolve(pasta), { apagar });
  const verbo = apagar ? 'apagadas' : 'a apagar (rode com --apagar)';
  console.log(
    `cópias mantidas: ${escolha.manter.length} (${escolha.diarias.length} diárias, ${escolha.mensais.length} mensais); ${verbo}: ${escolha.apagar.length}; ignoradas: ${escolha.ignoradas.length}`,
  );
}
