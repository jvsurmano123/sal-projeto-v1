import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { emailInternoDoUsuario, type UsuarioParaAutorizar } from '@central/dominio';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { geradorDeIdDoServidor } from './ids.ts';
import { comporPessoasSemEmail } from './pessoasSemEmailDoS.ts';

const URL_DO_SUPABASE = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const AMBIENTE = { urlDoSupabase: URL_DO_SUPABASE, chaveDeServico: CHAVE, chaveAnonima: CHAVE };
const CNPJ_DO_CONTRATO = '48370521000191';

function exigir(erro: { readonly message: string } | null): void {
  if (erro !== null) throw new Error(`Contrato da pessoa sem e-mail: ${erro.message}`);
}

function sufixo(): string {
  return geradorDeIdDoServidor.gerar().replaceAll('-', '').slice(0, 10);
}

async function clienteDoContrato(cliente: ClienteDoServidor): Promise<string> {
  const existente = await cliente.from('cliente').select('id').eq('cpf_cnpj', CNPJ_DO_CONTRATO).maybeSingle();
  exigir(existente.error);
  if (existente.data !== null) return existente.data.id;
  const id = geradorDeIdDoServidor.gerar();
  exigir(
    (
      await cliente
        .from('cliente')
        .insert({ id, nome: 'Cliente do contrato B3', cpf_cnpj: CNPJ_DO_CONTRATO, tipo_pessoa: 'juridica' })
    ).error,
  );
  return id;
}

async function criarAdmin(cliente: ClienteDoServidor, fazendaId: string): Promise<string> {
  const email = `admin.${sufixo()}@b3.contrato.teste`;
  const conta = await cliente.auth.admin.createUser({
    email,
    password: geradorDeIdDoServidor.gerar(),
    email_confirm: true,
  });
  exigir(conta.error);
  if (conta.data.user === null) throw new Error('Contrato da pessoa sem e-mail: a conta do admin não voltou');
  const adminId = conta.data.user.id;
  exigir((await cliente.from('usuario').insert({ id: adminId, nome: 'Admin B3', email, tipo: 'fazenda' })).error);
  exigir(
    (
      await cliente
        .from('usuario_fazenda')
        .insert({ id: geradorDeIdDoServidor.gerar(), usuario_id: adminId, fazenda_id: fazendaId, perfil: 'admin' })
    ).error,
  );
  return adminId;
}

async function montarFazendaComAdmin(cliente: ClienteDoServidor) {
  const fazendaId = geradorDeIdDoServidor.gerar();
  const clienteId = await clienteDoContrato(cliente);
  exigir(
    (
      await cliente.from('fazenda').insert({
        id: fazendaId,
        cliente_id: clienteId,
        nome: 'Fazenda do contrato B3',
        uf: 'MT',
        fuso: 'America/Cuiaba',
      })
    ).error,
  );
  const adminId = await criarAdmin(cliente, fazendaId);
  const autor: UsuarioParaAutorizar = {
    id: adminId,
    equipeMaxima: [],
    vinculos: [{ papel: 'usuario_fazenda', fazendaId, perfil: 'admin', retiros: [] }],
  };
  return { fazendaId, autor };
}

function clienteDeLogin() {
  return createClient(URL_DO_SUPABASE, CHAVE, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function entrar(email: string, senha: string) {
  return clienteDeLogin().auth.signInWithPassword({ email, password: senha });
}

async function idDaPessoa(cliente: ClienteDoServidor, nomeDeUsuario: string): Promise<string> {
  const lido = await cliente.from('usuario').select('id').eq('nome_de_usuario', nomeDeUsuario).single();
  exigir(lido.error);
  if (lido.data === null) throw new Error('Contrato da pessoa sem e-mail: a pessoa não foi gravada');
  return lido.data.id;
}

Deno.test('B3 · D-986 · a conta interna da pessoa sem e-mail não abre com o código provisório', async () => {
  const cliente = criarClienteDoServidor(AMBIENTE);
  const servidor = comporPessoasSemEmail(AMBIENTE);
  const { fazendaId, autor } = await montarFazendaComAdmin(cliente);
  const nomeDeUsuario = `b3.${sufixo()}`;
  const criada = await servidor.criarPessoa(autor, {
    fazendaId,
    nome: 'Pessoa do contrato B3',
    nomeDeUsuario,
    perfil: 'vaqueiro',
    retiros: [],
  });
  if (!criada.ok) throw new Error(`Contrato da pessoa sem e-mail: criar falhou (${criada.erro.codigo})`);
  const emailInterno = emailInternoDoUsuario(nomeDeUsuario);
  const comOCodigo = await entrar(emailInterno, criada.valor.codigo);
  assert.equal(comOCodigo.data.session, null);
  assert.notEqual(comOCodigo.error, null);
});

async function pessoaQueJaEntrou(cliente: ClienteDoServidor, servidor: ReturnType<typeof comporPessoasSemEmail>) {
  const { fazendaId, autor } = await montarFazendaComAdmin(cliente);
  const nomeDeUsuario = `b3.${sufixo()}`;
  const criada = await servidor.criarPessoa(autor, {
    fazendaId,
    nome: 'Pessoa da nova senha B3',
    nomeDeUsuario,
    perfil: 'vaqueiro',
    retiros: [],
  });
  if (!criada.ok) throw new Error(`Contrato da pessoa sem e-mail: criar falhou (${criada.erro.codigo})`);
  const senhaEscolhida = geradorDeIdDoServidor.gerar();
  const primeiro = await servidor.primeiroAcesso({
    usuario: nomeDeUsuario,
    codigo: criada.valor.codigo,
    novaSenha: senhaEscolhida,
    redeHash: geradorDeIdDoServidor.gerar(),
    aparelho: { aparelhoId: `aparelho-${sufixo()}`, agente: 'Contrato B3' },
  });
  assert.deepEqual(primeiro, { ok: true, valor: { concluido: true } });
  const emailInterno = emailInternoDoUsuario(nomeDeUsuario);
  const sessao = await entrar(emailInterno, senhaEscolhida);
  exigir(sessao.error);
  const tokenDeRenovacao = sessao.data.session?.refresh_token ?? '';
  assert.notEqual(tokenDeRenovacao, '');
  return { fazendaId, autor, nomeDeUsuario, emailInterno, senhaEscolhida, tokenDeRenovacao };
}

Deno.test('B3 · a nova senha provisória troca a senha e encerra a sessão aberta da pessoa', async () => {
  const cliente = criarClienteDoServidor(AMBIENTE);
  const servidor = comporPessoasSemEmail(AMBIENTE);
  const { fazendaId, autor, nomeDeUsuario, emailInterno, senhaEscolhida, tokenDeRenovacao } = await pessoaQueJaEntrou(
    cliente,
    servidor,
  );
  const usuarioId = await idDaPessoa(cliente, nomeDeUsuario);
  const nova = await servidor.novaSenhaProvisoria(autor, { fazendaId, usuarioId });
  if (!nova.ok) throw new Error(`Contrato da pessoa sem e-mail: nova senha falhou (${nova.erro.codigo})`);

  const renovada = await clienteDeLogin().auth.refreshSession({ refresh_token: tokenDeRenovacao });
  assert.equal(renovada.data.session, null);
  assert.notEqual(renovada.error, null);
  assert.equal((await entrar(emailInterno, senhaEscolhida)).data.session, null);
  assert.equal((await entrar(emailInterno, nova.valor.codigo)).data.session, null);
});

Deno.test('B3 · revisão do PR 634 · pessoa também na fazenda B: o admin da A não troca a senha dela', async () => {
  const cliente = criarClienteDoServidor(AMBIENTE);
  const servidor = comporPessoasSemEmail(AMBIENTE);
  const { fazendaId, autor, nomeDeUsuario, emailInterno, senhaEscolhida } = await pessoaQueJaEntrou(cliente, servidor);
  const usuarioId = await idDaPessoa(cliente, nomeDeUsuario);
  const fazendaB = await montarFazendaComAdmin(cliente);
  exigir(
    (
      await cliente.from('usuario_fazenda').insert({
        id: geradorDeIdDoServidor.gerar(),
        usuario_id: usuarioId,
        fazenda_id: fazendaB.fazendaId,
        perfil: 'gerente',
      })
    ).error,
  );

  const nova = await servidor.novaSenhaProvisoria(autor, { fazendaId, usuarioId });

  assert.equal(nova.ok ? 'ok' : nova.erro.codigo, 'pessoa_em_outra_fazenda');
  assert.notEqual((await entrar(emailInterno, senhaEscolhida)).data.session, null);
});

Deno.test('B3 · revisão do PR 634 · pessoa desativada na fazenda não recebe nova senha', async () => {
  const cliente = criarClienteDoServidor(AMBIENTE);
  const servidor = comporPessoasSemEmail(AMBIENTE);
  const { fazendaId, autor, nomeDeUsuario, emailInterno, senhaEscolhida } = await pessoaQueJaEntrou(cliente, servidor);
  const usuarioId = await idDaPessoa(cliente, nomeDeUsuario);
  exigir(
    (
      await cliente
        .from('usuario_fazenda')
        .update({ ativo: false })
        .eq('usuario_id', usuarioId)
        .eq('fazenda_id', fazendaId)
    ).error,
  );

  const nova = await servidor.novaSenhaProvisoria(autor, { fazendaId, usuarioId });

  assert.equal(nova.ok ? 'ok' : nova.erro.codigo, 'pessoa_inativa');
  assert.notEqual((await entrar(emailInterno, senhaEscolhida)).data.session, null);
});

Deno.test('B3 · alvo da equipe Máxima com linha em usuario_fazenda: o admin da fazenda não troca a senha', async () => {
  const cliente = criarClienteDoServidor(AMBIENTE);
  const servidor = comporPessoasSemEmail(AMBIENTE);
  const { fazendaId, autor, nomeDeUsuario, emailInterno, senhaEscolhida } = await pessoaQueJaEntrou(cliente, servidor);
  const usuarioId = await idDaPessoa(cliente, nomeDeUsuario);
  exigir(
    (
      await cliente
        .from('equipe_maxima')
        .insert({ id: geradorDeIdDoServidor.gerar(), usuario_id: usuarioId, papel: 'consultor', ativo: true })
    ).error,
  );

  const nova = await servidor.novaSenhaProvisoria(autor, { fazendaId, usuarioId });

  assert.equal(nova.ok ? 'ok' : nova.erro.codigo, 'pessoa_da_equipe_maxima');
  assert.notEqual((await entrar(emailInterno, senhaEscolhida)).data.session, null);
});
