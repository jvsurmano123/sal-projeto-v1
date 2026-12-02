import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { URL_LOCAL_PADRAO } from './semear-banco.mjs';
import { resolverDestino } from './importacao-app-atual/destino.mjs';
import { planejarImportacaoDaEstrutura } from './importacao-app-atual/planejar-estrutura.mjs';
import { planejarImportacaoDosLotes } from './importacao-app-atual/planejar-lotes.mjs';
import { planejarImportacaoDaNutricao } from './importacao-app-atual/planejar-nutricao.mjs';
import { consultaDeLeitura, gravacaoDoPlano, registroDeFalha } from './importacao-app-atual/sql.mjs';

const ESPACO_DE_NOMES_DA_IMPORTACAO = '5b0003200000400080000000000003a0';

export function idDeterministico(chave) {
  const bytes = createHash('sha1').update(ESPACO_DE_NOMES_DA_IMPORTACAO).update(chave).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const argumentosDoPsql = ({ host, porta, usuario, banco }) => [
  '-h',
  host,
  '-p',
  porta,
  '-U',
  usuario,
  '-d',
  banco,
  '-X',
  '-q',
  '-t',
  '-A',
  '-v',
  'ON_ERROR_STOP=1',
  '-v',
  'VERBOSITY=terse',
  '-1',
  '-f',
  '-',
];

const ambienteDoPsql = (conexao) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([nome]) => !nome.startsWith('PG'))),
  PGPASSWORD: conexao.senha,
  ...(conexao.ssl ? { PGSSLMODE: 'require' } : {}),
});

const comandoDoPsql = (conexao, executar) =>
  executar('psql', ['--version'], { stdio: 'ignore' }).status === 0
    ? ['psql', argumentosDoPsql(conexao)]
    : [
        'docker',
        [
          'run',
          '--rm',
          '-i',
          '--network',
          'host',
          '-e',
          'PGPASSWORD',
          '-e',
          'PGSSLMODE',
          'postgres:17',
          'psql',
          ...argumentosDoPsql(conexao),
        ],
      ];

function criarExecutorDeSql(conexao, executar) {
  const [programa, argumentos] = comandoDoPsql(conexao, executar);
  return (sql) => {
    const resultado = executar(programa, argumentos, {
      input: sql,
      env: ambienteDoPsql(conexao),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return { ok: resultado.status === 0, saida: String(resultado.stdout ?? '').trim() };
  };
}

export function importarAppAtual({
  url,
  ambiente = {},
  executar = spawnSync,
  gerarId = idDeterministico,
  agora = new Date(),
}) {
  const destino = resolverDestino(url, ambiente);
  if (!destino.ok) return { ok: false, erro: `recusado: ${destino.erro}` };
  if (!ambiente.IMPORTACAO_AUTOR_EMAIL) {
    return {
      ok: false,
      erro: 'recusado: informe IMPORTACAO_AUTOR_EMAIL (usuário da equipe Máxima que assina a importação).',
    };
  }

  const rodarSql = criarExecutorDeSql(destino.conexao, executar);
  const leitura = rodarSql(consultaDeLeitura(ambiente.IMPORTACAO_AUTOR_EMAIL));
  if (!leitura.ok) return { ok: false, erro: `a leitura do app atual falhou em ${destino.destino}.` };

  const lido = JSON.parse(leitura.saida);
  if (!lido.autorId) {
    return { ok: false, erro: 'recusado: IMPORTACAO_AUTOR_EMAIL não é um usuário ativo da equipe Máxima no central.' };
  }

  const estrutura = planejarImportacaoDaEstrutura({
    origem: { fazendas: lido.fazendas, retiros: lido.retiros, pastos: lido.pastos },
    destino: {
      dePara: lido.dePara,
      forrageiras: lido.forrageiras,
      revisoesDePasto: lido.revisoesDePasto,
      pastosComParametro: lido.pastosComParametro,
    },
    autorId: lido.autorId,
    gerarId,
  });

  const fusoPorFazenda = {
    ...lido.fusoPorFazenda,
    ...Object.fromEntries(estrutura.fazendas.map((fazenda) => [fazenda.id, fazenda.fuso])),
  };

  const lotes = planejarImportacaoDosLotes({
    origem: { lotes: lido.lotes, retiros: lido.retiros, pastos: lido.pastos },
    destino: {
      ligacoes: [...lido.dePara, ...estrutura.dePara],
      categorias: lido.categorias,
      ultimoCodigoPorFazenda: lido.ultimoCodigoPorFazenda,
      fusoPorFazenda,
      lotesComRevisao: lido.lotesComRevisao,
    },
    autorId: lido.autorId,
    gerarId,
    agora,
  });

  const nutricao = planejarImportacaoDaNutricao({
    origem: {
      fazendas: lido.fazendas,
      suplementos: lido.suplementos,
      insumos: lido.insumos,
      formulas: lido.formulas,
      lotes: lido.lotes,
    },
    destino: {
      ligacoes: [...lido.dePara, ...estrutura.dePara, ...lotes.dePara],
      categorias: lido.categorias,
      fusoPorFazenda,
      nomesDeSuplemento: lido.nomesDeSuplemento,
      nomesDeInsumo: lido.nomesDeInsumo,
      lotesComSuplementoAtual: lido.lotesComSuplementoAtual,
    },
    autorId: lido.autorId,
    gerarId,
  });

  const plano = {
    ...estrutura,
    ...lotes,
    ...nutricao,
    dePara: [...estrutura.dePara, ...lotes.dePara, ...nutricao.dePara],
    foraDaImportacao: { ...estrutura.foraDaImportacao, ...lotes.foraDaImportacao, ...nutricao.foraDaImportacao },
  };

  const execucao = {
    id: randomUUID(),
    ambiente: destino.ambiente,
    executadaPor: lido.autorId,
    aprovacao: destino.aprovacao,
  };
  const gravacao = rodarSql(gravacaoDoPlano({ plano, execucao }));
  if (!gravacao.ok) {
    rodarSql(registroDeFalha({ execucao, motivo: 'a gravação falhou e foi desfeita; nada mudou no central' }));
    return { ok: false, erro: `a gravação falhou em ${destino.destino} e foi desfeita.` };
  }
  return { ok: true, ambiente: destino.ambiente, destino: destino.destino, contagens: JSON.parse(gravacao.saida) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const resultado = importarAppAtual({ url: process.env.BANCO_URL || URL_LOCAL_PADRAO, ambiente: process.env });
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    process.exit(1);
  }
  const {
    origem,
    importados,
    criados,
    pastos_sem_parametro: semParametro,
    fora_da_importacao: fora,
  } = resultado.contagens;
  console.log(`ok: app atual importado no central (${resultado.ambiente}, ${resultado.destino})`);
  console.log(
    `  fazendas: ${importados.farms} de ${origem.farms} · retiros: ${importados.retiros} de ${origem.retiros}`,
  );
  console.log(`  pastos: ${importados.pastures} de ${origem.pastures} · sem parâmetro (em revisão): ${semParametro}`);
  console.log(
    `  lotes ativos: ${importados.lots} de ${origem.lots} · a revisar (categoria): ${resultado.contagens.lotes_a_revisar}` +
      ` · sem pasto (em revisão): ${resultado.contagens.lotes_sem_local}`,
  );
  const { cabecas } = resultado.contagens;
  console.log(`  cabeças: ${cabecas.importadas} importadas + ${cabecas.sem_pasto} em lotes sem pasto = ${cabecas.origem} na origem`);
  const { nutricao } = resultado.contagens;
  console.log(
    `  suplementos: ${importados.supplements} de ${origem.supplements} · sem tipo (a revisar): ${nutricao.suplementos_sem_tipo}` +
      ` · sem consumo de referência: ${nutricao.suplementos_sem_consumo} · sem peso do saco: ${nutricao.suplementos_sem_embalagem}`,
  );
  console.log(
    `  insumos: ${importados.supplement_ingredients} de ${origem.supplement_ingredients} · sem preço: ${nutricao.insumos_sem_preco}` +
      ` · inclusões das fórmulas: ${importados.supplement_formulas} de ${origem.supplement_formulas}`,
  );
  console.log(`  lotes com o suplemento atual guardado (P-02): ${nutricao.lotes_com_suplemento_atual}`);
  console.log(
    `  fora da importação: ${fora.retirosSemFazenda} retiros sem fazenda, ${fora.pastosSemRetiro} pastos sem retiro,` +
      ` ${fora.lotesSemFazenda} lotes sem fazenda, ${fora.suplementosSemFazendaOuNome} suplementos e` +
      ` ${fora.insumosSemFazendaOuNome} insumos sem fazenda ou nome, ${fora.inclusoesForaDaFormula} inclusões inválidas`,
  );
  console.log(
    `  criados agora: ${Object.entries(criados)
      .map(([nome, total]) => `${nome} ${total}`)
      .join(', ')}`,
  );
}
