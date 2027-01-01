import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { criarGerirEquipeMaxima } from '@central/aplicacao';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarConsultaDaPessoaAtivaSupabase } from './consultaDaPessoaAtivaSupabase.ts';
import { criarRepositorioDaEquipeMaximaSupabase, criarSessoesDoAuthHttp } from './equipeMaximaSupabase.ts';
import { geradorDeIdDoServidor } from './ids.ts';

const URL_DO_SUPABASE = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const AMBIENTE = { urlDoSupabase: URL_DO_SUPABASE, chaveDeServico: CHAVE, chaveAnonima: CHAVE };

function exigir(erro: { readonly message: string } | null): void {
  if (erro !== null) throw new Error(`Contrato da equipe Máxima: ${erro.message}`);
}

async function criarPessoaDaEquipe(
  cliente: ClienteDoServidor,
  pessoa: { readonly apelido: string; readonly papel: 'diretoria' | 'consultor'; readonly senha: string },
): Promise<{ readonly id: string; readonly email: string }> {
  const email = `${pessoa.apelido}.${geradorDeIdDoServidor.gerar()}@b2.contrato.teste`;
  const { data, error } = await cliente.auth.admin.createUser({ email, password: pessoa.senha, email_confirm: true });
  exigir(error);
  if (data.user === null) throw new Error('Contrato da equipe Máxima: a conta não voltou');
  const id = data.user.id;
  exigir(
    (await cliente.from('usuario').insert({ id, nome: pessoa.apelido, email, tipo: 'maxima', ativo: true })).error,
  );
  exigir(
    (
      await cliente
        .from('equipe_maxima')
        .insert({ id: geradorDeIdDoServidor.gerar(), usuario_id: id, papel: pessoa.papel })
    ).error,
  );
  return { id, email };
}

function clienteDeLogin() {
  return createClient(URL_DO_SUPABASE, CHAVE, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function gerirDeVerdade(cliente: ClienteDoServidor) {
  return criarGerirEquipeMaxima({
    equipe: criarRepositorioDaEquipeMaximaSupabase(cliente),
    sessoes: criarSessoesDoAuthHttp(AMBIENTE),
  });
}

async function entrar(email: string, senha: string) {
  return clienteDeLogin().auth.signInWithPassword({ email, password: senha });
}

Deno.test('D-942 · D-986 · desativar corta a sessão aberta: ela não renova e a pessoa não entra de novo', async () => {
  const cliente = criarClienteDoServidor(AMBIENTE);
  const senha = geradorDeIdDoServidor.gerar();
  const diretoria = await criarPessoaDaEquipe(cliente, { apelido: 'diretoria', papel: 'diretoria', senha });
  const consultor = await criarPessoaDaEquipe(cliente, { apelido: 'consultor', papel: 'consultor', senha });
  const sessao = await entrar(consultor.email, senha);
  exigir(sessao.error);
  const tokenDeRenovacao = sessao.data.session?.refresh_token ?? '';
  assert.notEqual(tokenDeRenovacao, '');
  const gerir = gerirDeVerdade(cliente);
  const comando = { tipo: 'desativar' } as const;
  const feito = await gerir(diretoria.id, { chave: geradorDeIdDoServidor.gerar(), usuarioId: consultor.id, comando });
  assert.deepEqual(feito, { ok: true, valor: { clientes: 0, paraGestor: 0, paraDiretoria: 0 } });
  const renovada = await clienteDeLogin().auth.refreshSession({ refresh_token: tokenDeRenovacao });
  assert.equal(renovada.data.session, null);
  assert.notEqual(renovada.error, null);
  assert.equal((await entrar(consultor.email, senha)).data.session, null);
  assert.equal(await criarConsultaDaPessoaAtivaSupabase(cliente)(consultor.id), false);
});

Deno.test('D-942 · reativar devolve a entrada sem devolver clientes', async () => {
  const cliente = criarClienteDoServidor(AMBIENTE);
  const senha = geradorDeIdDoServidor.gerar();
  const diretoria = await criarPessoaDaEquipe(cliente, { apelido: 'diretoria', papel: 'diretoria', senha });
  const consultor = await criarPessoaDaEquipe(cliente, { apelido: 'consultor', papel: 'consultor', senha });
  const gerir = gerirDeVerdade(cliente);
  const pedido = (tipo: 'desativar' | 'reativar') => ({
    chave: geradorDeIdDoServidor.gerar(),
    usuarioId: consultor.id,
    comando: { tipo },
  });
  const antiga = await entrar(consultor.email, senha);
  exigir(antiga.error);
  const tokenAntigo = antiga.data.session?.access_token ?? '';
  assert.equal((await clienteDeLogin().auth.getUser(tokenAntigo)).data.user?.id, consultor.id);
  assert.equal((await gerir(diretoria.id, pedido('desativar'))).ok, true);
  const reativado = await gerir(diretoria.id, pedido('reativar'));
  assert.deepEqual(reativado, { ok: true, valor: { clientes: 0, paraGestor: 0, paraDiretoria: 0 } });
  assert.equal((await clienteDeLogin().auth.getUser(tokenAntigo)).data.user, null);
  exigir((await entrar(consultor.email, senha)).error);
  assert.equal(await criarConsultaDaPessoaAtivaSupabase(cliente)(consultor.id), true);
});
