import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { FAZENDA_GRANDE } from './fazendaGrande.js';
import { urlDoBancoLocal, validarUrlLocal } from './semear-banco.mjs';

const DIAS = 180;
const DISTRIBUICOES_POR_DIA = 300;
const AVALIACOES_POR_DIA = 375;
const CHUVAS_POR_DIA = 75;
const EVENTOS_POR_DIA = DISTRIBUICOES_POR_DIA + AVALIACOES_POR_DIA + CHUVAS_POR_DIA;
const PASTOS = 300;
const RETIROS = 12;
const DIAS_NO_PACOTE = 62;
const META_DO_PACOTE_COMPRIMIDO_BYTES = 2_000_000;
const SEMENTE = 0xc3f4a8;
const MILISSEGUNDOS_POR_DIA = 86_400_000;

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARQUIVO_DA_MEDICAO = join(RAIZ, 'medicoes', 'fazenda-grande-banco.json');

const IDS = {
  usuario: 'c3e00001-0000-4000-8000-000000000001',
  cliente: 'c3e00002-0000-4000-8000-000000000001',
  fazenda: FAZENDA_GRANDE.fazendaId,
  usuarioFazenda: 'c3e00004-0000-4000-8000-000000000001',
  vinculo: 'c3e00005-0000-4000-8000-000000000001',
  suplemento: 'c3e00012-0000-4000-8000-000000000001',
  embalagem: 'c3e00013-0000-4000-8000-000000000001',
  insumo: 'c3e00014-0000-4000-8000-000000000001',
  formula: 'c3e00015-0000-4000-8000-000000000001',
  formulaVersao: 'c3e00016-0000-4000-8000-000000000001',
  formulaIngrediente: 'c3e00017-0000-4000-8000-000000000001',
  saldoDoSuplemento: 'c3e00018-0000-4000-8000-000000000001',
  saldoDoInsumo: 'c3e00019-0000-4000-8000-000000000001',
};

function identificador(prefixo, numero) {
  return `${prefixo}-0000-4000-8000-${String(numero).padStart(12, '0')}`;
}

const retiro = (numero) => identificador('c3e00006', numero);
const pasto = (numero) => identificador('c3e00007', numero);
const cocho = (numero) => identificador('c3e00008', numero);
const pluviometro = (numero) => identificador('c3e00009', numero);
const lote = (numero) => identificador('c3e00010', numero);
const composicao = (numero) => identificador('c3e00011', numero);
const loteCocho = (numero) => identificador('c3e00020', numero);
const evento = (numero) => identificador('c3e10000', numero);

const agora = process.env['FAZENDA_GRANDE_DIA'] ?? new Date().toISOString().slice(0, 10);

function diaDeslocado(diaBase, deslocamento) {
  return new Date(Date.parse(`${diaBase}T00:00:00Z`) + deslocamento * MILISSEGUNDOS_POR_DIA)
    .toISOString()
    .slice(0, 10);
}

function sorteio(semente) {
  let estado = semente >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let valor = estado;
    valor = Math.imul(valor ^ (valor >>> 15), valor | 1);
    valor ^= valor + Math.imul(valor ^ (valor >>> 7), valor | 61);
    return ((valor ^ (valor >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function texto(valor) {
  return `'${String(valor).replaceAll("'", "''")}'`;
}

function inserir(tabela, colunas, linhas) {
  if (linhas.length === 0) return '';
  return `INSERT INTO ${tabela} (${colunas.join(', ')}) VALUES\n${linhas.join(',\n')};\n`;
}

function limpeza() {
  const f = texto(IDS.fazenda);
  const c = texto(IDS.cliente);
  return [
    `DELETE FROM central.evento_agregado WHERE fazenda_id = ${f};`,
    `DELETE FROM central.sugestao_de_correcao WHERE fazenda_id = ${f};`,
    `DELETE FROM central.lote_cocho WHERE fazenda_id = ${f};`,
    `DELETE FROM central.lote_composicao WHERE fazenda_id = ${f};`,
    `DELETE FROM central.lote WHERE fazenda_id = ${f};`,
    `DELETE FROM central.evento WHERE fazenda_id = ${f};`,
    `DELETE FROM central.cocho WHERE fazenda_id = ${f};`,
    `DELETE FROM central.pluviometro WHERE fazenda_id = ${f};`,
    `DELETE FROM central.pasto WHERE fazenda_id = ${f};`,
    `DELETE FROM central.retiro WHERE fazenda_id = ${f};`,
    `DELETE FROM central.formula_ingrediente WHERE fazenda_id = ${f};`,
    `DELETE FROM central.formula_versao WHERE fazenda_id = ${f};`,
    `DELETE FROM central.formula WHERE fazenda_id = ${f};`,
    `DELETE FROM central.estoque_saldo WHERE fazenda_id = ${f};`,
    `DELETE FROM central.embalagem WHERE fazenda_id = ${f};`,
    `DELETE FROM central.insumo_fazenda WHERE fazenda_id = ${f};`,
    `DELETE FROM central.suplemento WHERE fazenda_id = ${f};`,
    `DELETE FROM central.usuario_fazenda WHERE fazenda_id = ${f};`,
    `DELETE FROM central.vinculo_fazenda WHERE fazenda_id = ${f};`,
    `DELETE FROM central.fazenda WHERE id = ${f};`,
    `DELETE FROM central.cliente WHERE id = ${c};`,
  ].join('\n');
}

function cadastros() {
  const f = texto(IDS.fazenda);
  const linhas = [];

  linhas.push(
    inserir(
      'central.cliente',
      ['id', 'nome', 'cpf_cnpj', 'tipo_pessoa'],
      [`(${texto(IDS.cliente)}, ${texto('Agropecuária Fazenda Grande Ltda')}, ${texto('99888777000166')}, 'juridica')`],
    ),
  );
  linhas.push(
    inserir(
      'central.fazenda',
      ['id', 'cliente_id', 'nome', 'municipio', 'uf', 'fuso'],
      [
        `(${f}, ${texto(IDS.cliente)}, ${texto('Fazenda Grande')}, ${texto('Sorriso')}, 'MT', ${texto(FAZENDA_GRANDE.fuso)})`,
      ],
    ),
  );
  linhas.push(
    inserir(
      'auth.users',
      [
        'id',
        'instance_id',
        'aud',
        'role',
        'email',
        'encrypted_password',
        'email_confirmed_at',
        'raw_app_meta_data',
        'raw_user_meta_data',
        'created_at',
        'updated_at',
        'confirmation_token',
        'recovery_token',
        'email_change_token_new',
        'email_change',
      ],
      [
        `(${texto(IDS.usuario)}, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', ${texto(
          FAZENDA_GRANDE.email,
        )}, crypt(${texto(FAZENDA_GRANDE.senha)}, gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', ` +
          `jsonb_build_object('full_name', ${texto('Administrador da Fazenda Grande')}), now(), now(), '', '', '', '')`,
      ],
    ).replace(');', ') ON CONFLICT (id) DO UPDATE SET encrypted_password = EXCLUDED.encrypted_password, email = EXCLUDED.email;'),
  );
  linhas.push(
    inserir(
      'auth.identities',
      ['id', 'provider_id', 'user_id', 'identity_data', 'provider', 'last_sign_in_at', 'created_at', 'updated_at'],
      [
        `(${texto(identificador('c3e00021', 1))}, ${texto(IDS.usuario)}, ${texto(IDS.usuario)}, ` +
          `jsonb_build_object('sub', ${texto(IDS.usuario)}, 'email', ${texto(FAZENDA_GRANDE.email)}, 'email_verified', true), ` +
          `'email', now(), now(), now())`,
      ],
    ).replace(');', ') ON CONFLICT (id) DO UPDATE SET identity_data = EXCLUDED.identity_data;'),
  );
  linhas.push(
    inserir(
      'central.usuario',
      ['id', 'nome', 'email', 'tipo', 'dois_fatores_obrigatorio'],
      [
        `(${texto(IDS.usuario)}, ${texto('Administrador da Fazenda Grande')}, ${texto(
          FAZENDA_GRANDE.email,
        )}, 'fazenda', false)`,
      ],
    ).replace(');', ') ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome, email = EXCLUDED.email, ativo = true;'),
  );
  linhas.push(
    inserir(
      'central.usuario_fazenda',
      ['id', 'usuario_id', 'fazenda_id', 'perfil', 'retiros'],
      [`(${texto(IDS.usuarioFazenda)}, ${texto(IDS.usuario)}, ${f}, 'admin', '{}'::uuid[])`],
    ),
  );
  linhas.push(
    inserir(
      'central.vinculo_fazenda',
      ['id', 'usuario_id', 'fazenda_id', 'papel_vinculo', 'origem'],
      [`(${texto(IDS.vinculo)}, ${texto(IDS.usuario)}, ${f}, 'usuario_fazenda', 'usuario_fazenda')`],
    ),
  );

  const retiros = Array.from(
    { length: RETIROS },
    (_, posicao) => `(${texto(retiro(posicao + 1))}, ${f}, ${texto(`Retiro ${String(posicao + 1).padStart(2, '0')}`)})`,
  );
  linhas.push(inserir('central.retiro', ['id', 'fazenda_id', 'nome'], retiros));

  const sortear = sorteio(SEMENTE);
  const pastos = Array.from({ length: PASTOS }, (_, posicao) => {
    const numero = posicao + 1;
    const area = (12 + sortear() * 48).toFixed(2);
    const retiroDoPasto = retiro((posicao % RETIROS) + 1);
    return `(${texto(pasto(numero))}, ${f}, ${texto(retiroDoPasto)}, ${texto(
      `Pasto ${String(numero).padStart(3, '0')}`,
    )}, ${area})`;
  });
  linhas.push(inserir('central.pasto', ['id', 'fazenda_id', 'retiro_id', 'nome', 'area_oficial_ha'], pastos));

  const cochos = Array.from(
    { length: PASTOS },
    (_, posicao) => `(${texto(cocho(posicao + 1))}, ${f}, ${texto(pasto(posicao + 1))}, ${texto(
      `Cocho ${String(posicao + 1).padStart(3, '0')}`,
    )}, true)`,
  );
  linhas.push(inserir('central.cocho', ['id', 'fazenda_id', 'pasto_id', 'nome', 'principal'], cochos));

  const pluviometros = Array.from(
    { length: RETIROS },
    (_, posicao) => `(${texto(pluviometro(posicao + 1))}, ${f}, ${texto(retiro(posicao + 1))}, ${texto(
      `Pluviômetro ${String(posicao + 1).padStart(2, '0')}`,
    )})`,
  );
  linhas.push(inserir('central.pluviometro', ['id', 'fazenda_id', 'retiro_id', 'nome'], pluviometros));

  linhas.push(
    inserir(
      'central.suplemento',
      ['id', 'fazenda_id', 'nome', 'tipo', 'consumo_referencia_g'],
      [`(${texto(IDS.suplemento)}, ${f}, ${texto('Sal mineral 80')}, 'mineral', 80)`],
    ),
  );
  linhas.push(
    inserir(
      'central.embalagem',
      ['id', 'fazenda_id', 'suplemento_id', 'nome', 'peso_kg'],
      [`(${texto(IDS.embalagem)}, ${f}, ${texto(IDS.suplemento)}, ${texto('Saco 25 kg')}, 25)`],
    ),
  );
  linhas.push(
    inserir(
      'central.insumo_fazenda',
      ['id', 'fazenda_id', 'nome', 'tipo', 'custo_kg'],
      [`(${texto(IDS.insumo)}, ${f}, ${texto('Núcleo mineral 120 P')}, 'nucleo', 4.2)`],
    ),
  );
  linhas.push(
    inserir(
      'central.estoque_saldo',
      ['id', 'fazenda_id', 'insumo_fazenda_id', 'suplemento_id', 'quilos', 'sacos'],
      [
        `(${texto(IDS.saldoDoSuplemento)}, ${f}, NULL, ${texto(IDS.suplemento)}, NULL, 800)`,
        `(${texto(IDS.saldoDoInsumo)}, ${f}, ${texto(IDS.insumo)}, NULL, 2400, NULL)`,
      ],
    ),
  );
  linhas.push(
    inserir(
      'central.formula',
      ['id', 'fazenda_id', 'suplemento_id'],
      [`(${texto(IDS.formula)}, ${f}, ${texto(IDS.suplemento)})`],
    ),
  );
  linhas.push(
    inserir(
      'central.formula_versao',
      ['id', 'fazenda_id', 'formula_id', 'numero', 'vigente_desde', 'motivo', 'autor_id'],
      [
        `(${texto(IDS.formulaVersao)}, ${f}, ${texto(IDS.formula)}, 1, CURRENT_DATE - 30, 'manual', ${texto(
          IDS.usuario,
        )})`,
      ],
    ),
  );
  linhas.push(
    inserir(
      'central.formula_ingrediente',
      ['id', 'fazenda_id', 'formula_versao_id', 'insumo_fazenda_id', 'inclusao'],
      [`(${texto(IDS.formulaIngrediente)}, ${f}, ${texto(IDS.formulaVersao)}, ${texto(IDS.insumo)}, 1)`],
    ),
  );

  return linhas.join('');
}

function eventosDosLotes() {
  const f = texto(IDS.fazenda);
  const linhas = [];
  const lista = [];
  for (let numero = 1; numero <= PASTOS; numero += 1) {
    lista.push(
      `(${texto(evento(numero))}, ${f}, 'lote_criado', CURRENT_DATE - ${DIAS}, ` +
        `((CURRENT_DATE - ${DIAS}) + time '12:00'), ${texto(IDS.usuario)}, 'app_campo', 3, 'aceito', '1', '{}'::jsonb)`,
    );
  }
  linhas.push(
    inserir(
      'central.evento',
      [
        'id',
        'fazenda_id',
        'tipo',
        'dia_fato',
        'registrado_em',
        'autor_id',
        'origem',
        'payload_versao',
        'situacao',
        'regra_versao',
        'payload',
      ],
      lista,
    ),
  );
  return linhas.join('');
}

function lotes() {
  const f = texto(IDS.fazenda);
  const categoria = `(SELECT c.id FROM central.categoria_animal c JOIN central.padrao_versao v ON v.id = c.padrao_versao_id
    WHERE v.estado = 'publicada' AND NOT c.tecnica AND c.codigo = 'boi_terminacao' ORDER BY v.numero DESC LIMIT 1)`;
  const raca = `(SELECT r.id FROM central.raca r JOIN central.padrao_versao v ON v.id = r.padrao_versao_id
    WHERE v.estado = 'publicada' ORDER BY v.numero DESC, r.ordem LIMIT 1)`;

  const listaDeLotes = Array.from({ length: PASTOS }, (_, posicao) => {
    const numero = posicao + 1;
    return `(${texto(lote(numero))}, ${f}, ${texto(`L-${String(numero).padStart(4, '0')}`)}, ${texto(
      `Lote ${String(numero).padStart(3, '0')}`,
    )}, 'pasto', ${texto(pasto(numero))}, ${texto(evento(numero))})`;
  });

  const listaDeComposicoes = Array.from({ length: PASTOS }, (_, posicao) => {
    const numero = posicao + 1;
    return `(${texto(composicao(numero))}, ${f}, ${texto(lote(numero))}, ${categoria}, 'macho', ` +
      `(date_trunc('month', CURRENT_DATE) - interval '30 months')::date, ${raca}, 100, 450, CURRENT_DATE - 7, false)`;
  });

  const listaDeCochos = Array.from({ length: PASTOS }, (_, posicao) => {
    const numero = posicao + 1;
    return `(${texto(loteCocho(numero))}, ${f}, ${texto(lote(numero))}, ${texto(cocho(numero))}, ${texto(
      IDS.suplemento,
    )}, ARRAY[${categoria}]::uuid[])`;
  });

  return (
    inserir(
      'central.lote',
      ['id', 'fazenda_id', 'codigo', 'nome', 'local_tipo', 'local_id', 'criado_por_evento_id'],
      listaDeLotes,
    ) +
    inserir(
      'central.lote_composicao',
      [
        'id',
        'fazenda_id',
        'lote_id',
        'categoria_id',
        'sexo',
        'era',
        'raca_id',
        'cabecas',
        'peso_medio_kg',
        'peso_data',
        'peso_estimado',
      ],
      listaDeComposicoes,
    ) +
    inserir(
      'central.lote_cocho',
      ['id', 'fazenda_id', 'lote_id', 'cocho_id', 'suplemento_id', 'categorias_atendidas'],
      listaDeCochos,
    )
  );
}

function linhaDeEvento(
  numeroDoEvento,
  dia,
  horario,
  tipo,
  payload,
) {
  return `${evento(numeroDoEvento)}\t${IDS.fazenda}\t${tipo}\t${dia}\t${dia}T${horario}Z\t${IDS.usuario}\tapp_campo\t3\taceito\t1\t${JSON.stringify(
    payload,
  )}`;
}

function eventosDoCampo() {
  const linhasDeEvento = [];
  const linhasDeAgregado = [];
  const versoes = new Map();
  const sortear = sorteio(SEMENTE + 1);
  let numeroDoEvento = PASTOS + 1;
  let distribuicoes = 0;
  let avaliacoes = 0;
  let chuvas = 0;
  const primeiroDia = DIAS - 1;

  const agregar = (numero, chaves) => {
    for (const chave of [...new Set(chaves)].sort()) {
      const versao = (versoes.get(chave) ?? 0) + 1;
      versoes.set(chave, versao);
      linhasDeAgregado.push(`${IDS.fazenda}\t${evento(numero)}\t${chave}\t${versao}`);
    }
  };

  for (let deslocamento = -primeiroDia; deslocamento <= 0; deslocamento += 1) {
    const dia = diaDeslocado(agora, deslocamento);
    for (let posicaoNoDia = 0; posicaoNoDia < EVENTOS_POR_DIA; posicaoNoDia += 1) {
      const horario = `${String(Math.floor(posicaoNoDia / 60)).padStart(2, '0')}:${String(
        posicaoNoDia % 60,
      ).padStart(2, '0')}`;
      if (posicaoNoDia < DISTRIBUICOES_POR_DIA) {
        const indice = distribuicoes % PASTOS;
        distribuicoes += 1;
        const numero = numeroDoEvento;
        numeroDoEvento += 1;
        linhasDeEvento.push(
          linhaDeEvento(numero, dia, horario, 'distribuicao', {
            cochoId: cocho(indice + 1),
            loteId: lote(indice + 1),
            suplementoId: IDS.suplemento,
            sacos: 6 + (sortear() < 0.5 ? 0 : 1),
            instrucaoSacos: null,
            modo: 'hoje',
            detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
          }),
        );
        agregar(numero, [`lote:${lote(indice + 1)}`, `suplemento:${IDS.suplemento}`]);
      } else if (posicaoNoDia < DISTRIBUICOES_POR_DIA + AVALIACOES_POR_DIA) {
        const indice = avaliacoes % PASTOS;
        avaliacoes += 1;
        const numero = numeroDoEvento;
        numeroDoEvento += 1;
        linhasDeEvento.push(
          linhaDeEvento(numero, dia, horario, 'avaliacao_pasto', {
            pastoId: pasto(indice + 1),
            condicao: 'boa',
            capim: null,
            alturaCm: 20 + Math.floor(sortear() * 8),
            infestacao: 1,
            tipoInvasoras: null,
            areaInvasorasPct: null,
            soloExpostoPct: 4,
            invasoras: null,
            perfilInvasoras: null,
            cupins: 'nenhum',
            erosao: 'nenhuma',
            cerca: 'boa',
            cocho: 'bom',
            aguada: 'boa',
            agricultura: null,
            observacao: null,
          }),
        );
        agregar(numero, [`pasto:${pasto(indice + 1)}`]);
      } else {
        const indice = chuvas % RETIROS;
        chuvas += 1;
        const numero = numeroDoEvento;
        numeroDoEvento += 1;
        linhasDeEvento.push(
          linhaDeEvento(numero, dia, horario, 'chuva', {
            retiroId: retiro(indice + 1),
            leituras: [{ pluviometroId: pluviometro(indice + 1), milimetros: 1 + Math.floor(sortear() * 30) }],
          }),
        );
        agregar(numero, [`retiro:${retiro(indice + 1)}`]);
      }
    }
  }

  return {
    total: numeroDoEvento - 1,
    sql:
      `COPY central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload_versao, situacao, regra_versao, payload) FROM STDIN;\n` +
      `${linhasDeEvento.join('\n')}\n\\.\n` +
      `COPY central.evento_agregado (fazenda_id, evento_id, agregado, versao) FROM STDIN;\n` +
      `${linhasDeAgregado.join('\n')}\n\\.\n`,
  };
}

const CHAVES_CONFERIDAS_SEMPRE_PELO_INDICE = 'SET LOCAL enable_seqscan = off;';

export function gerarFazendaGrande(dia = agora) {
  const eventos = eventosDoCampo();
  const sql = [
    'SET LOCAL search_path = public, extensions, pg_temp;',
    CHAVES_CONFERIDAS_SEMPRE_PELO_INDICE,
    'ANALYZE central.evento, central.evento_agregado, central.lote;',
    limpeza(),
    cadastros(),
    eventosDosLotes(),
    lotes(),
    eventos.sql,
  ].join('\n');
  return { sql, eventosNoTotal: eventos.total, dia };
}

function argumento(nome) {
  const posicao = process.argv.indexOf(nome);
  return posicao === -1 ? undefined : process.argv[posicao + 1];
}

function executarSql(conexao, sql) {
  const argumentos = [
    '-h',
    conexao.host,
    '-p',
    conexao.porta,
    '-U',
    conexao.usuario,
    '-d',
    conexao.banco,
    '-X',
    '-q',
    '-v',
    'ON_ERROR_STOP=1',
    '-1',
    '-f',
    '-',
  ];
  const ambiente = {
    ...Object.fromEntries(Object.entries(process.env).filter(([nome]) => !nome.startsWith('PG'))),
    PGPASSWORD: conexao.senha,
  };
  const versao = spawnSync('psql', ['--version'], { stdio: 'ignore' });
  const [programa, parametros] =
    versao.status === 0
      ? ['psql', argumentos]
      : [
          'docker',
          ['run', '--rm', '-i', '--network', 'host', '-e', 'PGPASSWORD', 'postgres:17', 'psql', ...argumentos],
        ];
  return spawnSync(programa, parametros, { input: sql, env: ambiente, stdio: ['pipe', 'inherit', 'inherit'] });
}

function consultar(conexao, sql) {
  const ambiente = {
    ...Object.fromEntries(Object.entries(process.env).filter(([nome]) => !nome.startsWith('PG'))),
    PGPASSWORD: conexao.senha,
  };
  const argumentos = [
    '-h',
    conexao.host,
    '-p',
    conexao.porta,
    '-U',
    conexao.usuario,
    '-d',
    conexao.banco,
    '-X',
    '-q',
    '-tA',
    '-c',
    sql,
  ];
  const versao = spawnSync('psql', ['--version'], { stdio: 'ignore' });
  const [programa, parametros] =
    versao.status === 0
      ? ['psql', argumentos]
      : [
          'docker',
          ['run', '--rm', '-i', '--network', 'host', '-e', 'PGPASSWORD', 'postgres:17', 'psql', ...argumentos],
        ];
  const execucao = spawnSync(programa, parametros, { env: ambiente, maxBuffer: 256 * 1024 * 1024 });
  if (execucao.status !== 0) throw new Error(`psql falhou: ${execucao.stderr?.toString() ?? 'sem detalhe'}`);
  return execucao.stdout.toString();
}

function medir(conexao) {
  const f = texto(IDS.fazenda);
  const pacote = consultar(conexao, `SELECT central.pacote_do_campo(${f})::text`).replace(/\n$/, '');
  mkdirSync(dirname(ARQUIVO_DA_MEDICAO), { recursive: true });
  writeFileSync(join(dirname(ARQUIVO_DA_MEDICAO), 'fazenda-grande-pacote.json'), pacote);
  const plano = consultar(
    conexao,
    `EXPLAIN (ANALYZE, TIMING OFF, SUMMARY ON) SELECT central.pacote_do_campo(${f})`,
  );
  const tempo = /Execution Time: ([\d.]+) ms/.exec(plano);
  const noPacote = consultar(
    conexao,
    `SELECT count(*) FROM central.evento e WHERE e.fazenda_id = ${f}
      AND (e.dia_fato >= (now() AT TIME ZONE ${texto(FAZENDA_GRANDE.fuso)})::date - ${DIAS_NO_PACOTE}
        OR e.situacao IN ('em_revisao', 'aguardando_aprovacao'))
      AND e.tipo NOT IN ('lote_criado', 'cocho_configurado')`,
  );
  return {
    pacoteBytes: Buffer.byteLength(pacote, 'utf8'),
    pacoteComprimidoBytes: gzipSync(Buffer.from(pacote, 'utf8')).length,
    rpcMilissegundos: tempo === null ? null : Number(tempo[1]),
    eventosNoPacote: Number(noPacote.trim()),
  };
}

const invocadoDiretamente = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invocadoDiretamente) {
  const dia = argumento('--dia') ?? agora;
  if (process.argv.includes('--conferir')) {
    const primeira = gerarFazendaGrande(dia);
    const segunda = gerarFazendaGrande(dia);
    const hash = (sql) => createHash('sha256').update(sql).digest('hex');
    if (hash(primeira.sql) !== hash(segunda.sql)) {
      console.error('ERRO: o gerador não é determinístico com a mesma semente.');
      process.exit(1);
    }
    console.log(
      `ok: gerador determinístico (${String(primeira.eventosNoTotal)} eventos, ${String(
        Buffer.byteLength(primeira.sql, 'utf8'),
      )} bytes de SQL)`,
    );
    process.exit(0);
  }

  const url = process.env['BANCO_URL'] ?? urlDoBancoLocal(process.env);
  const validacao = validarUrlLocal(url);
  if (!validacao.ok) {
    console.error(`ERRO: recusado: ${validacao.erro}`);
    process.exit(1);
  }
  const gerado = gerarFazendaGrande(dia);
  console.log(
    `gerando ${String(gerado.eventosNoTotal)} eventos em ${validacao.destino} (semente fixa, dia ${gerado.dia})…`,
  );
  const execucao = executarSql(validacao.conexao, gerado.sql);
  if (execucao.status !== 0) {
    console.error(`ERRO: o psql falhou em ${validacao.destino}.`);
    process.exit(1);
  }
  const medicoes = medir(validacao.conexao);
  mkdirSync(dirname(ARQUIVO_DA_MEDICAO), { recursive: true });
  const { sql, ...resumo } = gerado;
  writeFileSync(
    ARQUIVO_DA_MEDICAO,
    `${JSON.stringify({ ...resumo, ...medicoes, fazendaId: IDS.fazenda }, null, 2)}\n`,
  );
  console.log(
    `ok: fazenda grande em ${validacao.destino} · ${String(medicoes.eventosNoPacote)} eventos no pacote · ` +
      `${(medicoes.pacoteBytes / 1_000_000).toFixed(1)} MB sem compressão · ` +
      `${(medicoes.pacoteComprimidoBytes / 1_000_000).toFixed(1)} MB comprimido · ` +
      `RPC ${String(medicoes.rpcMilissegundos)} ms`,
  );
  if (medicoes.pacoteComprimidoBytes > META_DO_PACOTE_COMPRIMIDO_BYTES) {
    console.error(
      `ERRO: o pacote comprimido tem ${(medicoes.pacoteComprimidoBytes / 1_000_000).toFixed(1)} MB, ` +
        `acima da meta de 2 MB (D-232).`,
    );
    process.exit(1);
  }
}
