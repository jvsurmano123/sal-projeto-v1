import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { criarGerirEquipeMaxima } from '@central/aplicacao';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarConsultaDaPessoaAtivaSupabase } from './consultaDaPessoaAtivaSupabase.ts';
import { criarRepositorioDaEquipeMaximaSupabase, criarSessoesDoAuthHttp } from './equipeMaximaSupabase.ts';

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
  const email = `${pessoa.apelido}.${crypto.randomUUID()}@b2.contrato.teste`;
  const { data, error } = await cliente.auth.admin.createUser({ email, password: pessoa.senha, email_confirm: true });
  exigir(error);
  if (data.user === null) throw new Error('Contrato da equipe Máxima: a conta não voltou');
  const id = data.user.id;
  exigir(
    (await cliente.from('usuario').insert({ id, nome: pessoa.apelido, email, tipo: 'maxima', ativo: true })).error,
  );
  exigir(
    (await cliente.from('equipe_maxima').insert({ id: crypto.randomUUID(), usuario_id: id, papel: pessoa.papel }))
      .error,
  );
  return { id, email };
}

function clienteDeLogin() {
  return createClient(URL_DO_SUPABASE, CHAVE, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

Deno.test('D-942 · D-986 · desativar corta a sessão aberta: ela não renova e a pessoa não entra de novo', async () => {
  const cliente = criarClienteDoServidor(AMBIENTE);
  const senha = crypto.randomUUID();
  const diretoria = await criarPessoaDaEquipe(cliente, { apelido: 'diretoria', papel: 'diretoria', senha });
  const consultor = await criarPessoaDaEquipe(cliente, { apelido: 'consultor', papel: 'consultor', senha });
  const sessao = await clienteDeLogin().auth.signInWithPassword({ email: consultor.email, password: senha });
  exigir(sessao.error);
  const tokenDeRenovacao = sessao.data.session?.refresh_token ?? '';
  assert.notEqual(tokenDeRenovacao, '');

  const gerir = criarGerirEquipeMaxima({
    equipe: criarRepositorioDaEquipeMaximaSupabase(cliente),
    sessoes: criarSessoesDoAuthHttp(AMBIENTE),
  });
  const feito = await gerir(diretoria.id, {
    chave: crypto.randomUUID(),
    usuarioId: consultor.id,
    comando: { tipo: 'desativar' },
  });
  assert.deepEqual(feito, { ok: true, valor: { clientes: 0, paraGestor: 0, paraDiretoria: 0 } });

  const renovada = await clienteDeLogin().auth.refreshSession({ refresh_token: tokenDeRenovacao });
  assert.equal(renovada.data.session, null);
  assert.notEqual(renovada.error, null);
  const deNovo = await clienteDeLogin().auth.signInWithPassword({ email: consultor.email, password: senha });
  assert.equal(deNovo.data.session, null);
  assert.equal(await criarConsultaDaPessoaAtivaSupabase(cliente)(consultor.id), false);

  const reativado = await gerir(diretoria.id, {
    chave: crypto.randomUUID(),
    usuarioId: consultor.id,
    comando: { tipo: 'reativar' },
  });
  assert.equal(reativado.ok, true);
  const voltou = await clienteDeLogin().auth.signInWithPassword({ email: consultor.email, password: senha });
  exigir(voltou.error);
  assert.equal(await criarConsultaDaPessoaAtivaSupabase(cliente)(consultor.id), true);
});
