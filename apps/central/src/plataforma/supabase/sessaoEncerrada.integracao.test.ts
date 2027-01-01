import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '@central/contratos';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SENHA_DA_PROVA = 'senha-da-prova-de-sessao-1';
const SENHA_NOVA = 'senha-da-prova-de-sessao-2';
const email = `sessao-${randomUUID()}@maxima.test`;

type Cliente = SupabaseClient<Database, 'central'>;

let usuarioId = '';

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error(`O teste de integração precisa de ${nome} do Supabase local (pnpm -s banco:status -o env).`);
  }
  return valor;
}

function criar(chave: string, token?: string): Cliente {
  return createClient<Database, 'central'>(exigir('API_URL'), exigir(chave), {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
    ...(token === undefined ? {} : { global: { headers: { Authorization: `Bearer ${token}` } } }),
  });
}

async function entrar(senha: string): Promise<{ readonly cliente: Cliente; readonly token: string }> {
  const cliente = criar('ANON_KEY');
  const { data, error } = await cliente.auth.signInWithPassword({ email, password: senha });
  if (error !== null) throw new Error(`Não entrou: ${error.message}`);
  return { cliente, token: data.session.access_token };
}

async function leComOToken(token: string): Promise<{ tabela: number; funcao: unknown; login: boolean }> {
  const cliente = criar('ANON_KEY', token);
  const tabela = await cliente.from('usuario').select('id').eq('id', usuarioId);
  const funcao = await cliente.rpc('sessao_de_pessoa_ativa');
  const login = await cliente.auth.getUser(token);
  return { tabela: tabela.data?.length ?? 0, funcao: funcao.data, login: login.error === null };
}

const ABERTA = { tabela: 1, funcao: true, login: true };
const ENCERRADA = { tabela: 0, funcao: false, login: false };

beforeAll(async () => {
  const servico = criar('SERVICE_ROLE_KEY');
  const { data, error } = await servico.auth.admin.createUser({ email, password: SENHA_DA_PROVA, email_confirm: true });
  if (error !== null) throw new Error(`Pessoa da prova: ${error.message}`);
  usuarioId = data.user.id;
  const pessoa = await servico
    .from('usuario')
    .upsert({ id: usuarioId, nome: 'Pessoa da prova de sessão', email, tipo: 'fazenda', ativo: true });
  if (pessoa.error !== null) throw new Error(`Cadastro da prova: ${pessoa.error.message}`);
});

afterAll(async () => {
  await criar('SERVICE_ROLE_KEY').from('usuario').update({ ativo: false }).eq('id', usuarioId);
});

describe('sessão encerrada', () => {
  it('sair encerra o token no pedido seguinte', async () => {
    const { cliente, token } = await entrar(SENHA_DA_PROVA);
    expect(await leComOToken(token)).toEqual(ABERTA);
    await cliente.auth.signOut({ scope: 'local' });
    expect(await leComOToken(token)).toEqual(ENCERRADA);
  });

  it('trocar a senha mantém a sessão que trocou e encerra as outras', async () => {
    const antiga = await entrar(SENHA_DA_PROVA);
    const atual = await entrar(SENHA_DA_PROVA);
    const troca = await atual.cliente.auth.updateUser({ password: SENHA_NOVA });
    expect(troca.error).toBeNull();
    expect(await leComOToken(antiga.token)).toEqual(ENCERRADA);
    expect(await leComOToken(atual.token)).toEqual(ABERTA);
  });

  it('a senha provisória nova encerra todas as sessões', async () => {
    const primeira = await entrar(SENHA_NOVA);
    const segunda = await entrar(SENHA_NOVA);
    const { error } = await criar('SERVICE_ROLE_KEY').rpc('encerrar_sessoes_do_usuario', { p_usuario_id: usuarioId });
    expect(error).toBeNull();
    expect(await leComOToken(primeira.token)).toEqual(ENCERRADA);
    expect(await leComOToken(segunda.token)).toEqual(ENCERRADA);
  });
});
