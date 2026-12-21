// @ts-nocheck
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const RAIZ = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..');
const FOTO = 'src/campo/fotoDoAparelho.ts';
const JANELA = 'src/campo/janelaDoCampo.ts';
const SYNC = 'src/campo/aparelho/sincronizarCampo.ts';
const HORA = '!aceitoDepoisDoPacote || lancamentoForaDaJanelaDoCampo(item.lancamento.diaFato, diaDoPacote)';
const GUARDA = '  if (aceitoJaSomadoNoServidor(pacote, item)) return pacote;\n';
const SEM_AJUSTE = [SYNC, 'geradoEm >= agora ? geradoEm + 1 : agora', 'agora'];
const LIMITE = '> DIAS_DE_HISTORICO_NO_APARELHO';

const CASOS = [
  { nome: 'controle', dominio: [], app: [], mata: false },
  { nome: 'base-sem-guarda', dominio: [[FOTO, GUARDA, '']], app: [SEM_AJUSTE], mata: true },
  { nome: 'sem-condicao-da-hora', dominio: [[FOTO, '!aceitoDepoisDoPacote || ', '']], app: [], mata: true },
  { nome: 'sem-condicao-da-janela', dominio: [[FOTO, HORA, '!aceitoDepoisDoPacote']], app: [], mata: true },
  { nome: 'hora-maior-ou-igual', dominio: [[FOTO, "?? '') > geradoEm", "?? '') >= geradoEm"]], app: [], mata: true },
  {
    nome: 'limite-maior-ou-igual',
    dominio: [[JANELA, LIMITE, '>= DIAS_DE_HISTORICO_NO_APARELHO']],
    app: [],
    mata: true,
  },
  { nome: 'limite-mais-um', dominio: [[JANELA, LIMITE, '> 1 + DIAS_DE_HISTORICO_NO_APARELHO']], app: [], mata: true },
  {
    nome: 'janela-pelo-hoje-do-item',
    dominio: [[FOTO, 'diaFato, diaDoPacote', 'diaFato, item.hoje']],
    app: [],
    mata: true,
  },
  {
    nome: 'janela-pelo-dia-do-aparelho',
    dominio: [
      [
        FOTO,
        'diaNaFazenda(geradoEm, pacote.fuso)',
        "diaNaFazenda(paraInstante(Date.parse(item.enviadoEm ?? '') || 0), pacote.fuso)",
      ],
    ],
    app: [],
    mata: true,
  },
  {
    nome: 'janela-em-utc',
    dominio: [[FOTO, 'diaNaFazenda(geradoEm, pacote.fuso)', 'pacote.geradoEm.slice(0, 10)']],
    app: [],
    mata: true,
  },
  { nome: 'sem-pacote-nao-tratado', dominio: [[FOTO, ' || !pacoteBaixado(pacote)', '']], app: [], mata: true },
  { nome: 'sem-ajuste-do-aceite', dominio: [], app: [SEM_AJUSTE], mata: true },
  { nome: 'ajuste-so-maior', dominio: [], app: [[SYNC, 'geradoEm >= agora', 'geradoEm > agora']], mata: true },
  { nome: 'ajuste-sem-1ms', dominio: [], app: [[SYNC, 'geradoEm + 1', 'geradoEm']], mata: true },
];

function mutar(pasta, trocas) {
  for (const [arquivo, de, para] of trocas) {
    const caminho = join(pasta, arquivo);
    const texto = readFileSync(caminho, 'utf8');
    if (texto.split(de).length !== 2) throw new Error(`trecho não é único: ${de}`);
    writeFileSync(
      caminho,
      texto.replace(de, () => para),
    );
  }
}

function rodar(pasta, arquivos) {
  const saida = join(pasta, 'resultado.json');
  const feito = spawnSync(
    'pnpm',
    ['exec', 'vitest', 'run', '--root', pasta, '--reporter=json', `--outputFile=${saida}`, ...arquivos],
    { cwd: RAIZ, encoding: 'utf8' },
  );
  const json = JSON.parse(readFileSync(saida, 'utf8'));
  const casos = json.testResults.flatMap(({ assertionResults }) => assertionResults);
  if (casos.length === 0) throw new Error(`nada executado: ${feito.stdout}${feito.stderr}`);
  return {
    total: casos.length,
    falhas: casos
      .filter(({ status }) => status === 'failed')
      .map(({ fullName, failureMessages }) => `${fullName} :: ${String(failureMessages[0]).split('\n')[0]}`),
  };
}

describe.skipIf(!process.env.GITHUB_ACTIONS)('QA SAA-60 · mutações', () => {
  it.each(CASOS)('$nome', { timeout: 180_000 }, ({ nome, dominio, app, mata }) => {
    const pastaDominio = join(RAIZ, 'packages', `qa-dom-${nome}`);
    const pastaApp = join(RAIZ, 'packages', `qa-app-${nome}`);
    try {
      for (const [origem, destino] of [
        ['dominio', pastaDominio],
        ['aplicacao', pastaApp],
      ]) {
        cpSync(join(RAIZ, 'packages', origem), destino, {
          recursive: true,
          verbatimSymlinks: true,
          filter: (caminho) => !caminho.includes('/node_modules'),
        });
      }
      mkdirSync(join(pastaApp, 'node_modules/@central'), { recursive: true });
      symlinkSync(pastaDominio, join(pastaApp, 'node_modules/@central/dominio'));
      mutar(pastaDominio, dominio);
      mutar(pastaApp, app);
      const autor = [
        rodar(pastaDominio, ['src/campo/fotoDoAparelho.test.ts', 'src/campo/janelaDoCampo.test.ts']),
        rodar(pastaApp, ['src/campo/aparelho/campoNoAparelho.test.ts']),
      ];
      const qa = [
        rodar(pastaDominio, ['src/campo/qaSaa60.test.ts']),
        rodar(pastaApp, ['src/campo/aparelho/qaSaa60.test.ts']),
      ];
      const falhasDoAutor = autor.flatMap(({ falhas }) => falhas);
      const falhasDoQa = qa.flatMap(({ falhas }) => falhas);
      const linhas = [
        `MUTACAO ${nome}: autor ${falhasDoAutor.length ? 'PEGOU' : 'NAO PEGOU'} (${falhasDoAutor.length} de ${autor[0].total}+${autor[1].total}); QA ${falhasDoQa.length ? 'PEGOU' : 'NAO PEGOU'} (${falhasDoQa.length} de ${qa[0].total}+${qa[1].total})`,
        ...falhasDoAutor.map((f) => `  MUT-AUTOR ${nome} | ${f}`),
        ...falhasDoQa.map((f) => `  MUT-QA ${nome} | ${f}`),
      ];
      console.log(linhas.join('\n'));
      expect(falhasDoAutor.length + falhasDoQa.length > 0).toBe(mata);
    } finally {
      rmSync(pastaDominio, { recursive: true, force: true });
      rmSync(pastaApp, { recursive: true, force: true });
    }
  });
});
