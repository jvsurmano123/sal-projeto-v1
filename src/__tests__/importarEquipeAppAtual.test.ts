import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  motivoParaNaoCriarAPessoa,
  planejarImportacaoDaEquipe,
  type ConsultorDeOrigem,
  type EntradaDaEquipe,
} from '../../scripts/importacao-app-atual/planejar-equipe.mjs';
import { consultaDeLeitura, gravacaoDoPlano } from '../../scripts/importacao-app-atual/sql.mjs';
import { idDeterministico, type ExecutorDoImportador } from '../../scripts/importar-app-atual.mjs';
import {
  consultaDaEquipe,
  definirEquipe,
  gravacaoDaEquipe,
  lerListaDaEquipe,
  planejarEquipeDefinida,
  validarListaDaEquipe,
  type PessoaLida,
} from '../../scripts/definir-equipe.mjs';

const raiz = resolve(__dirname, '../..');
const URL_LOCAL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const FAZENDA_A_ORIGEM = 'a7a10002-0000-4000-8000-000000000001';
const FAZENDA_B_ORIGEM = 'a7a10002-0000-4000-8000-000000000002';
const FAZENDA_A = 'c0000002-0000-4000-8000-000000000001';
const FAZENDA_B = 'c0000002-0000-4000-8000-000000000002';
const CLIENTE_A = 'c0000001-0000-4000-8000-000000000001';
const CLIENTE_B = 'c0000001-0000-4000-8000-000000000002';
const CONSULTOR_A = 'a7a10001-0000-4000-8000-000000000001';
const CONSULTOR_B = 'a7a10001-0000-4000-8000-000000000005';
const OUTRO_CONSULTOR = '5eed0001-0000-4000-8000-000000000007';
const AGORA = '2026-12-02T02:30:00Z';

const consultor = (id: string, campos: Partial<ConsultorDeOrigem> = {}): ConsultorDeOrigem => ({
  id,
  fazendaOrigemId: FAZENDA_A_ORIGEM,
  nome: 'Consultora',
  email: 'consultora@maxima.test',
  usuarioTipo: null,
  emailEmUsoPorOutro: false,
  jaEConsultor: false,
  ...campos,
});

const entrada = (
  consultores: ConsultorDeOrigem[],
  destino: Partial<EntradaDaEquipe['destino']> = {},
): EntradaDaEquipe => ({
  origem: { consultores },
  destino: {
    ligacoes: [
      { tabelaOrigem: 'farms', idOrigem: FAZENDA_A_ORIGEM, tabelaDestino: 'fazenda', idDestino: FAZENDA_A },
      { tabelaOrigem: 'farms', idOrigem: FAZENDA_B_ORIGEM, tabelaDestino: 'fazenda', idDestino: FAZENDA_B },
    ],
    clientePorFazenda: { [FAZENDA_A]: CLIENTE_A, [FAZENDA_B]: CLIENTE_B },
    fusoPorFazenda: { [FAZENDA_A]: 'America/Sao_Paulo', [FAZENDA_B]: 'America/Cuiaba' },
    responsaveisPorCliente: {},
    revisoesDeConsultor: [],
    ...destino,
  },
  gerarId: idDeterministico,
  agora: AGORA,
});

const seedDoisConsultores = () => [
  consultor(CONSULTOR_A, { nome: 'Renata Campos Albuquerque', email: 'consultora.exemplo@maxima.test' }),
  consultor(CONSULTOR_B, {
    fazendaOrigemId: FAZENDA_B_ORIGEM,
    nome: 'Fábio Lacerda Pinto',
    email: 'consultor.boavista@maxima.test',
  }),
];

describe('spec 0004 §3.1 · perfil controller com fazenda vira consultor responsável pelo cliente (#321)', () => {
  it('D-832 · o usuário usa o mesmo id do auth.users e mantém o e-mail de login, como equipe Máxima', () => {
    const plano = planejarImportacaoDaEquipe(entrada(seedDoisConsultores()));
    expect(plano.usuarios).toEqual([
      { id: CONSULTOR_A, nome: 'Renata Campos Albuquerque', email: 'consultora.exemplo@maxima.test' },
      { id: CONSULTOR_B, nome: 'Fábio Lacerda Pinto', email: 'consultor.boavista@maxima.test' },
    ]);
    expect(plano.dePara).toEqual(
      expect.arrayContaining([
        { tabelaOrigem: 'profiles', idOrigem: CONSULTOR_A, tabelaDestino: 'usuario', idDestino: CONSULTOR_A },
      ]),
    );
  });

  it('D-715 · cada um ganha a equipe_maxima de consultor e a atribuição de responsável no cliente da própria fazenda', () => {
    const plano = planejarImportacaoDaEquipe(entrada(seedDoisConsultores()));
    expect(plano.equipe.map((linha) => linha.usuarioId)).toEqual([CONSULTOR_A, CONSULTOR_B]);
    expect(plano.atribuicoes.map(({ clienteId, consultorId }) => ({ clienteId, consultorId }))).toEqual([
      { clienteId: CLIENTE_A, consultorId: CONSULTOR_A },
      { clienteId: CLIENTE_B, consultorId: CONSULTOR_B },
    ]);
    expect(plano.revisoesDeConsultor).toEqual([]);
    expect(plano.perfisResolvidos).toEqual([CONSULTOR_A, CONSULTOR_B]);
  });

  it('a atribuição começa no dia da fazenda da importação, no fuso de cada fazenda', () => {
    const plano = planejarImportacaoDaEquipe(entrada(seedDoisConsultores()));
    expect(plano.atribuicoes.map((a) => a.inicio)).toEqual(['2026-12-01', '2026-12-01']);
    const depois = planejarImportacaoDaEquipe({ ...entrada(seedDoisConsultores()), agora: '2026-12-02T03:30:00Z' });
    expect(depois.atribuicoes.map((a) => a.inicio)).toEqual(['2026-12-02', '2026-12-01']);
  });

  it('D-833 · a atribuição vai para o cliente atual da fazenda, mesmo que o consultor já tenha trocado o provisório pelo real', () => {
    const real = 'c0000001-0000-4000-8000-0000000000aa';
    const plano = planejarImportacaoDaEquipe(entrada(seedDoisConsultores(), { clientePorFazenda: { [FAZENDA_A]: real, [FAZENDA_B]: CLIENTE_B } }));
    expect(plano.atribuicoes[0].clienteId).toBe(real);
  });

  it('D-740 · quem já é usuário Máxima no central não é recriado, só ligado e atribuído', () => {
    const plano = planejarImportacaoDaEquipe(entrada([consultor(CONSULTOR_A, { usuarioTipo: 'maxima', jaEConsultor: true })]));
    expect(plano.usuarios).toEqual([]);
    expect(plano.equipe).toEqual([]);
    expect(plano.atribuicoes).toHaveLength(1);
    expect(plano.dePara.map((d) => d.tabelaDestino)).toEqual(['usuario', 'atribuicao_cliente']);
  });
});

describe('sem par claro, o controller vai para a revisão e nada é adivinhado (#321)', () => {
  it.each([
    ['sem e-mail de login (D-832)', { email: null }, 'sem_email'],
    ['sem nome no cadastro', { nome: '  ' }, 'sem_nome'],
    ['e-mail já usado por outro usuário do central', { emailEmUsoPorOutro: true }, 'email_em_uso'],
    ['já é usuário de fazenda no central', { usuarioTipo: 'fazenda' as const }, 'usuario_de_fazenda'],
  ])('%s: nem usuário, nem equipe, nem atribuição', (_nome, campos, motivo) => {
    const plano = planejarImportacaoDaEquipe(entrada([consultor(CONSULTOR_A, campos)]));
    expect(plano.usuarios).toEqual([]);
    expect(plano.equipe).toEqual([]);
    expect(plano.atribuicoes).toEqual([]);
    expect(plano.revisoesDeConsultor).toEqual([
      expect.objectContaining({ perfilOrigemId: CONSULTOR_A, motivo, fazendaId: FAZENDA_A, usuarioId: null }),
    ]);
    expect(motivoParaNaoCriarAPessoa(consultor(CONSULTOR_A, campos))).toBe(motivo);
  });

  it('spec 0004 §3.1 · controller sem fazenda vai para a revisão do dono, sem fazenda', () => {
    const plano = planejarImportacaoDaEquipe(entrada([consultor(CONSULTOR_A, { fazendaOrigemId: null })]));
    expect(plano.revisoesDeConsultor).toEqual([
      expect.objectContaining({ motivo: 'sem_fazenda', fazendaId: null, usuarioId: null }),
    ]);
    expect(plano.dePara).toEqual([]);
  });

  it('controller sem fazenda que o dono já pôs na equipe pela lista (equipe:definir) fica resolvido', () => {
    const plano = planejarImportacaoDaEquipe(
      entrada([consultor(CONSULTOR_A, { fazendaOrigemId: null, usuarioTipo: 'maxima' })]),
    );
    expect(plano.revisoesDeConsultor).toEqual([]);
    expect(plano.perfisResolvidos).toEqual([CONSULTOR_A]);
  });

  it('controller de fazenda que não foi importada vai para a revisão', () => {
    const plano = planejarImportacaoDaEquipe(
      entrada([consultor(CONSULTOR_A, { fazendaOrigemId: 'a7a10002-0000-4000-8000-000000000099' })]),
    );
    expect(plano.revisoesDeConsultor[0]).toMatchObject({ motivo: 'fazenda_nao_importada', fazendaId: null });
  });

  it('D-342 · dois controllers na mesma fazenda: os dois viram consultores, mas o responsável fica para a revisão', () => {
    const plano = planejarImportacaoDaEquipe(
      entrada([consultor(CONSULTOR_A), consultor(CONSULTOR_B, { email: 'outro@maxima.test', nome: 'Outro' })]),
    );
    expect(plano.usuarios).toHaveLength(2);
    expect(plano.equipe).toHaveLength(2);
    expect(plano.atribuicoes).toEqual([]);
    expect(plano.revisoesDeConsultor.map((r) => [r.motivo, r.fazendaId, r.usuarioId])).toEqual([
      ['varios_na_fazenda', FAZENDA_A, CONSULTOR_A],
      ['varios_na_fazenda', FAZENDA_A, CONSULTOR_B],
    ]);
  });

  it('D-715 · cliente que já tem outro responsável no central não ganha um segundo: vai para a revisão', () => {
    const plano = planejarImportacaoDaEquipe(
      entrada([consultor(CONSULTOR_A)], { responsaveisPorCliente: { [CLIENTE_A]: [OUTRO_CONSULTOR] } }),
    );
    expect(plano.atribuicoes).toEqual([]);
    expect(plano.equipe).toHaveLength(1);
    expect(plano.revisoesDeConsultor[0]).toMatchObject({ motivo: 'cliente_com_responsavel', usuarioId: CONSULTOR_A });
  });
});

describe('C10 · idempotência: a atribuição mudada à mão no central não é desfeita (#321)', () => {
  const primeira = planejarImportacaoDaEquipe(entrada(seedDoisConsultores()));
  const ligacoes = [...entrada([]).destino.ligacoes, ...primeira.dePara];

  it('com o de-para da primeira rodada, a segunda não cria nada', () => {
    const segunda = planejarImportacaoDaEquipe(entrada(seedDoisConsultores(), { ligacoes }));
    expect(segunda.usuarios).toEqual([]);
    expect(segunda.equipe).toEqual([]);
    expect(segunda.atribuicoes).toEqual([]);
    expect(segunda.revisoesDeConsultor).toEqual([]);
    expect(segunda.dePara).toEqual([]);
  });

  it('o gestor trocou o responsável à mão: a próxima importação não recria a atribuição antiga nem abre revisão', () => {
    const segunda = planejarImportacaoDaEquipe(
      entrada(seedDoisConsultores(), { ligacoes, responsaveisPorCliente: { [CLIENTE_A]: [OUTRO_CONSULTOR] } }),
    );
    expect(segunda.atribuicoes).toEqual([]);
    expect(segunda.revisoesDeConsultor).toEqual([]);
  });

  it('a equipe_maxima inativada à mão não volta: o de-para já existe', () => {
    const segunda = planejarImportacaoDaEquipe(entrada(seedDoisConsultores(), { ligacoes }));
    expect(segunda.equipe).toEqual([]);
  });

  it('o responsável que o dono escolheu à mão resolve a revisão desse controller, sem nova atribuição', () => {
    const plano = planejarImportacaoDaEquipe(
      entrada([consultor(CONSULTOR_A), consultor(CONSULTOR_B, { email: 'outro@maxima.test' })], {
        responsaveisPorCliente: { [CLIENTE_A]: [CONSULTOR_B] },
      }),
    );
    expect(plano.atribuicoes).toEqual([]);
    expect(plano.perfisResolvidos).toEqual([CONSULTOR_B]);
    expect(plano.revisoesDeConsultor.map((r) => r.perfilOrigemId)).toEqual([CONSULTOR_A]);
  });

  it('revisão pendente igual não é regravada e revisão resolvida à mão pelo dono não é reaberta', () => {
    const semFazenda = consultor(CONSULTOR_A, { fazendaOrigemId: null });
    const pendente = { perfilOrigemId: CONSULTOR_A, motivo: 'sem_fazenda' as const, fazendaId: null, usuarioId: null };
    expect(
      planejarImportacaoDaEquipe(entrada([semFazenda], { revisoesDeConsultor: [{ ...pendente, resolvida: false }] }))
        .revisoesDeConsultor,
    ).toEqual([]);
    expect(
      planejarImportacaoDaEquipe(
        entrada([consultor(CONSULTOR_A, { email: null })], { revisoesDeConsultor: [{ ...pendente, resolvida: true }] }),
      ).revisoesDeConsultor,
    ).toEqual([]);
    expect(
      planejarImportacaoDaEquipe(
        entrada([consultor(CONSULTOR_A, { email: null })], { revisoesDeConsultor: [{ ...pendente, resolvida: false }] }),
      ).revisoesDeConsultor.map((r) => r.motivo),
    ).toEqual(['sem_email']);
  });

  it('os ids são determinísticos', () => {
    const outra = planejarImportacaoDaEquipe(entrada(seedDoisConsultores()));
    expect(outra.atribuicoes.map((a) => a.id)).toEqual(primeira.atribuicoes.map((a) => a.id));
    expect(outra.equipe.map((e) => e.id)).toEqual(primeira.equipe.map((e) => e.id));
  });
});

describe('SQL da equipe na importação (#321)', () => {
  it('lê só os perfis controller, com o e-mail do auth.users, e o responsável atual de cada cliente', () => {
    const sql = consultaDeLeitura('consultor@maxima.test');
    expect(sql).toContain("WHERE p.role = 'controller'");
    expect(sql).toContain('LEFT JOIN auth.users au ON au.id = p.id');
    expect(sql).toContain("'responsaveisPorCliente'");
    expect(sql).toMatch(/tabela_origem IN \([^)]*'profiles'/);
  });

  it('D-740, D-910 · grava usuário Máxima com 2FA, só consultor, e confere C7 e que nenhum perfil de fazenda entrou', () => {
    const plano = planejarImportacaoDaEquipe(entrada(seedDoisConsultores()));
    const sql = gravacaoDoPlano({
      plano: {
        clientes: [],
        fazendas: [],
        retiros: [],
        pastos: [],
        parametros: [],
        revisoesPendentes: [],
        eventos: [],
        lotes: [],
        composicoes: [],
        revisoesDeLote: [],
        suplementos: [],
        embalagens: [],
        insumos: [],
        formulas: [],
        versoesDeFormula: [],
        ingredientesDaFormula: [],
        suplementosAtuaisDeLote: [],
        ...plano,
        foraDaImportacao: {
          retirosSemFazenda: 0,
          pastosSemRetiro: 0,
          lotesSemFazenda: 0,
          lotesSemPasto: 0,
          cabecasSemPasto: 0,
          suplementosSemFazendaOuNome: 0,
          insumosSemFazendaOuNome: 0,
          inclusoesForaDaFormula: 0,
        },
      },
      execucao: { id: 'e', ambiente: 'local', executadaPor: 'autor' },
    });
    expect(sql).toContain("'maxima', true FROM");
    expect(sql).toContain("x.\"usuarioId\", 'consultor' FROM");
    expect(sql).toContain("'responsavel', x.inicio");
    expect(sql).toContain("RAISE EXCEPTION 'C7:");
    expect(sql).toContain("RAISE EXCEPTION 'D-910:");
    expect(sql).toContain('WHERE r.resolvida_em IS NULL');
    expect(sql).not.toMatch(/(INSERT INTO|UPDATE|DELETE FROM)\s+(public|auth)\./i);
  });
});

describe('pnpm equipe:definir · gestores e diretoria técnica só pela lista do dono (#321)', () => {
  it('o comando aponta para o script', () => {
    const pkg = JSON.parse(readFileSync(resolve(raiz, 'package.json'), 'utf8'));
    expect(pkg.scripts['equipe:definir']).toBe('node scripts/definir-equipe.mjs');
  });

  it('aceita gestor com região, diretoria e diretoria técnica sem região', () => {
    const validacao = validarListaDaEquipe([
      { email: ' Gestor@Maxima.test ', papel: 'gestor', regiao: ' Centro-Oeste ' },
      { email: 'dt@maxima.test', papel: 'diretoria_tecnica' },
      { email: 'dir@maxima.test', papel: 'diretoria' },
    ]);
    expect(validacao).toEqual({
      ok: true,
      itens: [
        { posicao: 1, email: 'Gestor@Maxima.test', papel: 'gestor', regiao: 'Centro-Oeste' },
        { posicao: 2, email: 'dt@maxima.test', papel: 'diretoria_tecnica', regiao: null },
        { posicao: 3, email: 'dir@maxima.test', papel: 'diretoria', regiao: null },
      ],
    });
  });

  it('nunca por suposição: recusa a lista inteira, apontando o item e sem repetir o e-mail', () => {
    const validacao = validarListaDaEquipe([
      { email: 'gestor@maxima.test', papel: 'gestor' },
      { email: 'c@maxima.test', papel: 'consultor' },
      { email: 'dt@maxima.test', papel: 'diretoria_tecnica', regiao: 'Norte' },
      { email: 'sem-arroba', papel: 'diretoria' },
      { email: 'x@maxima.test', papel: 'dono' },
      { email: 'dt@maxima.test', papel: 'diretoria_tecnica' },
      { email: 'DT@maxima.test', papel: 'diretoria_tecnica' },
    ]);
    expect(validacao.ok).toBe(false);
    expect(validacao.erros).toEqual([
      'item 1: gestor precisa da região',
      'item 2: consultor vem da importação (perfil controller), não da lista',
      'item 3: diretoria e diretoria técnica não têm região',
      'item 4: e-mail ausente ou inválido',
      'item 5: papel precisa ser gestor, diretoria, diretoria_tecnica',
      'item 7: repete uma pessoa com o mesmo papel e região',
    ]);
    expect(validarListaDaEquipe([]).ok).toBe(false);
    expect(validarListaDaEquipe({}).ok).toBe(false);
  });

  const pessoa = (posicao: number, campos: Partial<PessoaLida> = {}): PessoaLida => ({
    posicao,
    logins: 1,
    usuarioId: `a7a10001-0000-4000-8000-00000000000${posicao}`,
    nome: `Pessoa ${posicao}`,
    usuarioTipo: null,
    usuarioAtivo: null,
    emailEmUsoPorOutro: false,
    regiaoExistente: null,
    ...campos,
  });

  it('cria o usuário Máxima que ainda não existe e reaproveita a região pelo nome, sem duplicar por caixa', () => {
    const plano = planejarEquipeDefinida({
      itens: [
        { posicao: 1, email: 'g1@maxima.test', papel: 'gestor', regiao: 'norte' },
        { posicao: 2, email: 'g2@maxima.test', papel: 'gestor', regiao: 'Norte' },
        { posicao: 3, email: 'g3@maxima.test', papel: 'gestor', regiao: 'Centro-Oeste' },
      ],
      pessoas: [
        pessoa(1),
        pessoa(2, { usuarioTipo: 'maxima', usuarioAtivo: true }),
        pessoa(3, { regiaoExistente: 'Centro-Oeste' }),
      ],
      gerarId: idDeterministico,
    });
    expect(plano.ok).toBe(true);
    if (!plano.ok) return;
    expect(plano.regioesNovas.map((r) => r.nome)).toEqual(['norte']);
    expect(plano.linhas.map((l) => [l.nome, l.regiao])).toEqual([
      ['Pessoa 1', 'norte'],
      [null, 'norte'],
      ['Pessoa 3', 'Centro-Oeste'],
    ]);
  });

  it.each([
    [{ logins: 0 }, 'não tem login no Auth: convide a pessoa antes'],
    [{ logins: 2 }, 'o e-mail tem mais de um login no Auth'],
    [{ usuarioTipo: 'fazenda' as const, usuarioAtivo: true }, 'é usuário de fazenda no central, não da equipe Máxima'],
    [{ usuarioTipo: 'maxima' as const, usuarioAtivo: false }, 'está inativo no central'],
    [{ emailEmUsoPorOutro: true }, 'o e-mail já é de outro usuário do central'],
    [{ nome: null }, 'não tem nome no cadastro do app atual'],
  ])('recusa a pessoa sem par claro no banco: %o', (campos, erro) => {
    const plano = planejarEquipeDefinida({
      itens: [{ posicao: 1, email: 'p@maxima.test', papel: 'diretoria_tecnica', regiao: null }],
      pessoas: [pessoa(1, campos)],
      gerarId: idDeterministico,
    });
    expect(plano).toEqual({ ok: false, erros: [`item 1: ${erro}`] });
  });

  it('D-740 · grava numa transação: usuário Máxima com 2FA, região nova e o papel, sem apagar nem desativar ninguém', () => {
    const sql = gravacaoDaEquipe({
      regioesNovas: [{ id: 'r', nome: "Vale d'Ouro" }],
      linhas: [{ equipeId: 'e', usuarioId: 'u', nome: 'Pessoa', email: 'p@maxima.test', papel: 'gestor', regiao: "Vale d'Ouro" }],
    });
    expect(sql).toContain("'maxima', true");
    expect(sql).toContain('INSERT INTO central.regiao');
    expect(sql).toContain('INSERT INTO central.equipe_maxima');
    expect(sql).toContain("Vale d''Ouro");
    expect(sql).not.toMatch(/DELETE FROM|UPDATE\s+central\.|ativo = false/i);
    expect(consultaDaEquipe([{ posicao: 1, email: "o'b@maxima.test", papel: 'diretoria', regiao: null }])).toMatch(
      /^SET TRANSACTION READ ONLY;/,
    );
  });

  const simular = (pessoas: unknown[], statusDaGravacao = 0) => {
    const entradas: string[] = [];
    const executar: ExecutorDoImportador = (programa, _argumentos, opcoes) => {
      if (programa === 'psql' && opcoes.input === undefined) return { status: 0 };
      entradas.push(opcoes.input ?? '');
      if (entradas.length === 1) return { status: 0, stdout: JSON.stringify(pessoas) };
      return {
        status: statusDaGravacao,
        stdout: JSON.stringify({ usuarios_criados: 1, regioes_criadas: 0, papeis_criados: 1 }),
      };
    };
    return { entradas, executar };
  };

  it('ENG-082 · só roda em banco local ou com as travas de homologação e produção da importação', () => {
    const { entradas, executar } = simular([]);
    const resultado = definirEquipe({
      url: 'postgresql://postgres:x@db.abcdefghijklmnopqrst.supabase.co:5432/postgres',
      lista: [{ email: 'dt@maxima.test', papel: 'diretoria_tecnica' }],
      executar,
    });
    expect(resultado.ok).toBe(false);
    expect(entradas).toEqual([]);
  });

  it('ENG-112 · lista recusada não grava nada e a mensagem não traz o e-mail', () => {
    const { entradas, executar } = simular([pessoa(1, { logins: 0 })]);
    const resultado = definirEquipe({
      url: URL_LOCAL,
      lista: [{ email: 'dt@maxima.test', papel: 'diretoria_tecnica' }],
      executar,
    });
    expect(resultado).toEqual({
      ok: false,
      erro: 'lista recusada, nada foi gravado:\n  item 1: não tem login no Auth: convide a pessoa antes',
    });
    expect(entradas).toHaveLength(1);
  });

  it('lista válida lê, grava e devolve as contagens', () => {
    const { entradas, executar } = simular([pessoa(1)]);
    const resultado = definirEquipe({
      url: URL_LOCAL,
      lista: [{ email: 'dt@maxima.test', papel: 'diretoria_tecnica' }],
      executar,
    });
    expect(resultado).toEqual({
      ok: true,
      ambiente: 'local',
      destino: '127.0.0.1:54322/postgres',
      naLista: 1,
      contagens: { usuarios_criados: 1, regioes_criadas: 0, papeis_criados: 1 },
    });
    expect(entradas[1]).toContain('INSERT INTO central.equipe_maxima');
  });

  it('a gravação que falha é desfeita e avisada', () => {
    const { executar } = simular([pessoa(1)], 3);
    const resultado = definirEquipe({
      url: URL_LOCAL,
      lista: [{ email: 'dt@maxima.test', papel: 'diretoria_tecnica' }],
      executar,
    });
    expect(resultado).toEqual({ ok: false, erro: 'a gravação da equipe falhou em 127.0.0.1:54322/postgres e foi desfeita.' });
  });

  it('lê a lista do arquivo JSON e recusa arquivo ausente ou inválido', () => {
    expect(lerListaDaEquipe(undefined).ok).toBe(false);
    expect(lerListaDaEquipe('lista.json', () => '[{"email":"a@b.test","papel":"diretoria"}]')).toEqual({
      ok: true,
      lista: [{ email: 'a@b.test', papel: 'diretoria' }],
    });
    expect(lerListaDaEquipe('lista.json', () => 'não é json')).toEqual({
      ok: false,
      erro: 'não consegui ler o arquivo da lista como JSON.',
    });
  });
});
