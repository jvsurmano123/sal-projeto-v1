import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ARQUIVO_DAS_EXCECOES = 'scripts/auditoria-excecoes.json';
export const SEVERIDADES_QUE_BLOQUEIAM = ['high', 'critical'];

function identificador(advisory) {
  return advisory.github_advisory_id ?? advisory.cves?.[0] ?? String(advisory.id);
}

export function excecoesDoTexto(conteudo) {
  const lido = JSON.parse(conteudo);
  return Array.isArray(lido.excecoes) ? lido.excecoes : [];
}

export function erroDaAuditoria(relatorio) {
  if (typeof relatorio !== 'object' || relatorio === null) {
    return 'a saída do pnpm audit não é um objeto';
  }
  if ('error' in relatorio) {
    const erro = relatorio.error;
    const codigo = typeof erro === 'object' && erro !== null && 'code' in erro ? String(erro.code) : 'desconhecido';
    return `o pnpm audit respondeu com erro (${codigo})`;
  }
  const advisories = relatorio.advisories;
  if (typeof advisories !== 'object' || advisories === null || Array.isArray(advisories)) {
    return 'a saída do pnpm audit não trouxe advisories';
  }
  return undefined;
}

export function advisoriesBloqueantes(relatorio, excecoes) {
  const advisories = Object.values(relatorio?.advisories ?? {});
  const liberados = new Set(excecoes.flatMap((excecao) => excecao.advisories.map((id) => `${excecao.pacote}:${id}`)));
  return advisories
    .filter((advisory) => SEVERIDADES_QUE_BLOQUEIAM.includes(advisory.severity))
    .filter((advisory) => !liberados.has(`${advisory.module_name}:${identificador(advisory)}`))
    .map((advisory) => ({
      pacote: advisory.module_name,
      severidade: advisory.severity,
      id: identificador(advisory),
      caminhos: (advisory.findings ?? []).flatMap((achado) => achado.paths ?? []),
    }))
    .sort((a, b) => `${a.pacote}${a.id}`.localeCompare(`${b.pacote}${b.id}`));
}

export function excecoesSemUso(relatorio, excecoes) {
  const advisories = Object.values(relatorio?.advisories ?? {});
  const presentes = new Set(advisories.map((advisory) => `${advisory.module_name}:${identificador(advisory)}`));
  return excecoes
    .flatMap((excecao) => excecao.advisories.map((id) => `${excecao.pacote}:${id}`))
    .filter((chave) => !presentes.has(chave))
    .sort();
}

function lerAuditoria() {
  try {
    return execFileSync('pnpm', ['audit', '--prod', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (erro) {
    const saida = typeof erro.stdout === 'string' ? erro.stdout : '';
    if (saida.trim() !== '') return saida;
    throw erro;
  }
}

function principal() {
  const relatorio = JSON.parse(lerAuditoria());
  const erro = erroDaAuditoria(relatorio);
  if (erro !== undefined) {
    console.error(`ENG-208: não foi possível auditar as dependências: ${erro}.`);
    process.exitCode = 1;
    return;
  }
  const excecoes = excecoesDoTexto(readFileSync(ARQUIVO_DAS_EXCECOES, 'utf8'));
  const bloqueantes = advisoriesBloqueantes(relatorio, excecoes);
  const semUso = excecoesSemUso(relatorio, excecoes);
  if (semUso.length > 0) {
    console.warn(`Exceções de auditoria sem advisory correspondente (revisar ${ARQUIVO_DAS_EXCECOES}):`);
    for (const chave of semUso) console.warn(`  ${chave}`);
  }
  if (bloqueantes.length === 0) {
    console.log('Auditoria de dependências de produção: nenhuma vulnerabilidade alta ou crítica fora das exceções.');
    return;
  }
  console.error('ENG-208: vulnerabilidade alta ou crítica em dependência de produção fora das exceções:');
  for (const bloqueante of bloqueantes) {
    console.error(`  ${bloqueante.severidade} ${bloqueante.pacote} (${bloqueante.id})`);
    for (const caminho of bloqueante.caminhos) console.error(`    ${caminho}`);
  }
  console.error(`Corrija a versão ou registre a exceção justificada em ${ARQUIVO_DAS_EXCECOES}.`);
  process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
