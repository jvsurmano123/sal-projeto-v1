/**
 * Trava da main: issue no corpo, ADR completo e checks verdes no SHA, para PR de qualquer tamanho. Roda da main; o PR é só dado.
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const REPO = process.env.GITHUB_REPOSITORY ?? "";
const TOKEN = process.env.GITHUB_TOKEN ?? "";
const NUM = Number(process.env.PR_NUMBER);
const HEAD = process.env.PR_HEAD_SHA ?? "";
if (!/^[\w.-]+\/[\w.-]+$/.test(REPO) || !Number.isInteger(NUM) || NUM < 1 || !/^[0-9a-f]{40}$/.test(HEAD) || !TOKEN) {
  console.error("::error title=pre-portao-rfr::Contexto do workflow inválido.");
  process.exit(1);
}
const API = `${process.env.GITHUB_API_URL ?? "https://api.github.com"}/repos/${REPO}`;
const REQUIRED = ["mudancas", "verificacoes-rapidas", "qualidade", "testes", "build", "edge-functions", "banco", "backup", "central-acesso", "central-campo"];
const E2E_COMUM = ["apps/central/**", "packages/dominio/**", "packages/aplicacao/**", "packages/contratos/**", "packages/ui/**", "supabase/config.toml", "supabase/migrations/**", "supabase/seed/**", "scripts/banco.sh", "scripts/semear-banco.mjs", ".github/workflows/**", ".github/actions/**", "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "tsconfig*.json"];
const E2E_CAMPO = [...E2E_COMUM, "supabase/functions/**"];
const ADR_RE = /^docs\/adr\/.+\.md$/i;
const SECOES = ["Contexto e problema", "Decisão", "Alternativas consideradas", "Consequências e riscos", "Dados/PII", "Acesso e permissões", "Retenção e expurgo", "Rollback/reversão", "Dependências e impacto", "Plano de migração/adoção"];

const limpar = (t) => String(t).replace(/[\r\n\t\u0000-\u001f]+/g, " ").slice(0, 220);
const esc = (s) => s.replace(/[.+^${}()|[\]\\]/g, "\\$&");

async function api(path, init = {}) {
  const r = await fetch(`${API}${path}`, {
    ...init,
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${TOKEN}`, "X-GitHub-Api-Version": "2022-11-28", ...(init.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`GitHub API ${path.split("?")[0]} respondeu HTTP ${r.status}`);
  return r.json();
}

async function paginas(path) {
  const itens = [];
  for (let p = 1; ; p += 1) {
    const lote = await api(`${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${p}`);
    itens.push(...lote);
    if (lote.length < 100) return itens;
  }
}

async function checksDoSha() {
  const itens = [];
  for (let p = 1; ; p += 1) {
    const lote = await api(`/commits/${HEAD}/check-runs?per_page=100&page=${p}`);
    itens.push(...lote.check_runs);
    if (lote.check_runs.length < 100) return itens;
  }
}

async function esperarChecks(arquivos) {
  const limite = Date.now() + Number(process.env.PRE_PORTAO_WAIT_SECONDS ?? 1500) * 1000;
  const caminhos = arquivos.map((a) => a.filename);
  const e2eExigido = (nome) => {
    if (nome === "central-acesso") return caminhos.some((f) => E2E_COMUM.some((p) => casaEscopo(p, f)));
    if (nome === "central-campo") return caminhos.some((f) => E2E_CAMPO.some((p) => casaEscopo(p, f)));
    return false;
  };
  let pausa = 15_000;
  for (;;) {
    const porNome = new Map();
    for (const c of await checksDoSha()) {
      const antigo = porNome.get(c.name);
      if (!antigo || c.id > antigo.id) porNome.set(c.name, c);
    }
    const pendentes = [];
    const ruins = [];
    for (const nome of REQUIRED) {
      const c = porNome.get(nome);
      if (!c || c.status !== "completed") pendentes.push(nome);
      else if (c.conclusion === "skipped" && e2eExigido(nome)) ruins.push(`${nome} (skipped, exigido para a mudança)`);
      else if (!["success", "skipped", "neutral"].includes(c.conclusion)) ruins.push(`${nome} (${c.conclusion})`);
    }
    if (ruins.length) return [`CI obrigatório vermelho no SHA ${HEAD.slice(0, 8)}: ${ruins.join(", ")}`];
    if (!pendentes.length) return [];
    if (Date.now() >= limite) return [`CI obrigatório pendente/ausente no SHA ${HEAD.slice(0, 8)}: ${pendentes.join(", ")}`];
    await new Promise((r) => setTimeout(r, Math.min(pausa, Math.max(1000, limite - Date.now()))));
    pausa = Math.min(60_000, Math.round(pausa * 1.5));
  }
}

function lerNoGit(rev, caminho) {
  const r = spawnSync("git", ["show", `${rev}:${caminho}`], { maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`não foi possível ler ${caminho} em ${rev.slice(0, 8)}`);
  return r.stdout.includes(0) ? null : r.stdout.toString("utf8");
}

function validarAdr(caminho, conteudo) {
  const linhas = conteudo.split(/\r?\n/);
  const inicio = linhas.findIndex((l) => /^##\s+Checklist de seções\s*$/i.test(l.trim()));
  if (inicio < 0) return [`ADR ${caminho}: falta o bloco ## Checklist de seções`];
  let fim = linhas.length;
  for (let i = inicio + 1; i < linhas.length; i += 1) if (/^#{1,2}\s+/.test(linhas[i])) { fim = i; break; }
  const bloco = linhas.slice(inicio + 1, fim);
  const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const erros = [];
  if (bloco.some((l) => /^\s*(?:[-*]|\d+\.)\s*(?:\[[ x]\]\s*)?$/.test(l))) erros.push(`ADR ${caminho}: item vazio no Checklist de seções`);
  for (const secao of SECOES) {
    const chave = norm(secao);
    const achados = bloco.filter((l) => norm(l).includes(chave));
    if (!achados.length) { erros.push(`ADR ${caminho}: falta a seção "${secao}" no Checklist de seções`); continue; }
    if (!achados.some((l) => /\[x\]/i.test(l) || /n[aã]o se aplica\s*:\s*\S/i.test(l))) erros.push(`ADR ${caminho}: seção "${secao}" sem [x] ou não se aplica: motivo`);
  }
  return erros;
}

function casaEscopo(padrao, arquivo) {
  if (!padrao.includes("*")) return padrao.endsWith("/") ? arquivo.startsWith(padrao) : arquivo === padrao;
  const regex = padrao.split("**").map((parte) => parte.split("*").map(esc).join("[^/]*")).join(".*");
  return new RegExp(`^${regex}$`).test(arquivo);
}

async function main() {
  const [pr, arquivos] = await Promise.all([
    api(`/pulls/${NUM}`),
    paginas(`/pulls/${NUM}/files`),
  ]);
  const erros = [];
  if (pr.head?.sha !== HEAD) erros.push(`Head do PR mudou (${String(pr.head?.sha).slice(0, 8)}); resultado do SHA ${HEAD.slice(0, 8)} não vale para o SHA atual`);
  if (arquivos.length !== pr.changed_files) erros.push(`A API listou ${arquivos.length} de ${pr.changed_files} arquivos; não dá para conferir ADR e E2E exigido`);
  if (!/\bSAA-\d+\b/.test(pr.body ?? "")) erros.push("Falta o identificador da issue (SAA-xxx) no corpo do PR");
  for (const a of arquivos) {
    if (!ADR_RE.test(a.filename) || a.status === "removed") continue;
    const conteudo = lerNoGit(HEAD, a.filename);
    erros.push(...(conteudo === null ? [`ADR ${a.filename}: não é um arquivo de texto`] : validarAdr(a.filename, conteudo)));
  }
  // Corpo e ADR não dependem do CI: com erro neles, avisa na hora, sem esperar os checks.
  if (!erros.length) erros.push(...(await esperarChecks(arquivos)));
  const unicos = [...new Set(erros)];
  for (const erro of unicos) console.log(`::error title=pre-portao-rfr::${limpar(erro)}`);
  const resumo = unicos.length
    ? `## pré-portão RfR: bloqueado\n\n${unicos.map((e) => `- ${limpar(e)}`).join("\n")}\n`
    : `## pré-portão RfR: verde\n\n- Issue, ADRs e checks obrigatórios validados no SHA ${HEAD.slice(0, 8)}.\n`;
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, resumo, { flag: "a" });
  console.log(unicos.length ? `pré-portão RfR bloqueado com ${unicos.length} pendência(s).` : "pré-portão RfR verde.");
  process.exitCode = unicos.length ? 1 : 0;
}

main().catch((erro) => {
  console.log(`::error title=pre-portao-rfr::Falha ao avaliar o pré-portão: ${limpar(erro instanceof Error ? erro.message : erro)}`);
  process.exit(1);
});
