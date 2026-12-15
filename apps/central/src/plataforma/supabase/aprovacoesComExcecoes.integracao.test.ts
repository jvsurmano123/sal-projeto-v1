import type { FazendaDaPessoa } from '@central/aplicacao';
import type { Database, Json } from '@central/contratos';
import { areaDaFazendaLiberada, type PedidoDeAprovacao, type TipoDoPedido } from '@central/dominio';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../tests/acesso/codigoDoAutenticador';
import { criarClienteSupabase, type ClienteSupabase } from './clienteSupabase';
import { criarLeitorDasFazendasDaPessoaSupabase } from './leitorDasFazendasDaPessoaSupabase';
import { relogioDoAparelho } from '../relogio';
import { porQueNaoDecide } from '../../funcionalidades/administracao/porQueNaoDecide.ts';
import { gruposDaFazenda } from '../../funcionalidades/casca/menuDaFazenda.ts';

const SERRA = '5eed0003-0000-4000-8000-000000000001';
const GERENTE_SEM_APROVAR = 'gerente-sem-pbc@serradourada.test';
const VAQUEIRO_COM_APROVAR = 'vaqueiro@serradourada.test';
const GERENTE = 'gerente@serradourada.test';
const CAPATAZ_SEM_APROVAR = 'capataz@serradourada.test';
const DESLIGADO = 'A permissão de aprovar está desligada para você nesta fazenda.';

type Servico = SupabaseClient<Database, 'central'>;
type Pessoa = { readonly id: string; readonly excecoesOriginais: NonNullable<Json> };

const fatores: Array<{ readonly cliente: ClienteSupabase; readonly id: string }> = [];
const alteradas: Pessoa[] = [];

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error(`O teste de integração precisa de ${nome} do Supabase local (pnpm -s banco:status -o env).`);
  }
  return valor;
}

function servico(): Servico {
  return createClient<Database, 'central'>(exigir('API_URL'), exigir('SERVICE_ROLE_KEY'), {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function entrarComo(email: string): Promise<{ readonly cliente: ClienteSupabase; readonly id: string }> {
  const cliente = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
  const { data, error } = await cliente.auth.signInWithPassword({ email, password: SENHA_LOCAL_DO_SEED });
  if (error !== null) throw new Error(`Não entrou como ${email}: ${error.message}`);
  const inscricao = await cliente.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `integracao-excecoes-${String(relogioDoAparelho.agora())}`,
  });
  if (inscricao.error !== null) throw new Error(`Não ligou o autenticador de ${email}: ${inscricao.error.message}`);
  const confirmacao = await cliente.auth.mfa.challengeAndVerify({
    factorId: inscricao.data.id,
    code: codigoDoAutenticador(inscricao.data.totp.secret, Number(relogioDoAparelho.agora())),
  });
  if (confirmacao.error !== null)
    throw new Error(`Não confirmou o autenticador de ${email}: ${confirmacao.error.message}`);
  fatores.push({ cliente, id: inscricao.data.id });
  return { cliente, id: data.user.id };
}

async function gravarExcecoes(banco: Servico, usuarioId: string, excecoes: NonNullable<Json>): Promise<void> {
  const atual = await banco
    .from('usuario_fazenda')
    .select('excecoes')
    .eq('usuario_id', usuarioId)
    .eq('fazenda_id', SERRA)
    .single();
  if (atual.error !== null) throw new Error(`Perfil do seed: ${atual.error.message}`);
  alteradas.push({ id: usuarioId, excecoesOriginais: atual.data.excecoes });
  const gravada = await banco
    .from('usuario_fazenda')
    .update({ excecoes })
    .eq('usuario_id', usuarioId)
    .eq('fazenda_id', SERRA);
  if (gravada.error !== null) throw new Error(`Exceção do teste: ${gravada.error.message}`);
}

const sessoes = new Map<string, Promise<{ readonly cliente: ClienteSupabase; readonly id: string }>>();

function sessaoDe(email: string): Promise<{ readonly cliente: ClienteSupabase; readonly id: string }> {
  const aberta = sessoes.get(email) ?? entrarComo(email);
  sessoes.set(email, aberta);
  return aberta;
}

async function fazendaDaSessao(email: string): Promise<{ readonly id: string; readonly fazenda: FazendaDaPessoa }> {
  const { cliente, id } = await sessaoDe(email);
  const lidas = await criarLeitorDasFazendasDaPessoaSupabase(cliente).lerFazendasDaPessoa(id);
  if (!lidas.ok) throw new Error(`Leitura falhou: ${JSON.stringify(lidas.erro)}`);
  const fazenda = lidas.valor.find(({ fazendaId }) => fazendaId === SERRA);
  if (fazenda === undefined) throw new Error(`${email} não tem a Serra Dourada.`);
  return { id, fazenda };
}

function pedido(tipo: TipoDoPedido): PedidoDeAprovacao {
  return {
    id: `pedido-${tipo}`,
    fazendaId: SERRA,
    versao: 1,
    tipo,
    titulo: tipo,
    detalhe: 'Lote T-03',
    solicitanteId: 'outra-pessoa',
    solicitadoEm: '2026-12-01T12:00:00Z',
    situacao: 'pendente',
    motivo: null,
    decididoPor: null,
    decididoEm: null,
  };
}

function motivo(tipo: TipoDoPedido, sessao: { readonly id: string; readonly fazenda: FazendaDaPessoa }) {
  return porQueNaoDecide({ origem: 'pedido', pedido: pedido(tipo) }, sessao.id, sessao.fazenda);
}

beforeAll(async () => {
  const banco = servico();
  const { data, error } = await banco.auth.admin.listUsers();
  if (error !== null) throw new Error(`Usuários do seed: ${error.message}`);
  const idDe = (email: string) => data.users.find((usuario) => usuario.email === email)?.id ?? '';
  await gravarExcecoes(banco, idDe(GERENTE_SEM_APROVAR), [
    { permissao: 'ver_pbc', estado: 'desliga' },
    { permissao: 'aprovar', estado: 'desliga' },
  ]);
  await gravarExcecoes(banco, idDe(VAQUEIRO_COM_APROVAR), [{ permissao: 'aprovar', estado: 'liga' }]);
  await gravarExcecoes(banco, idDe(CAPATAZ_SEM_APROVAR), []);
});

afterAll(async () => {
  const banco = servico();
  for (const { id, excecoesOriginais } of alteradas) {
    const restaurada = await banco
      .from('usuario_fazenda')
      .update({ excecoes: excecoesOriginais })
      .eq('usuario_id', id)
      .eq('fazenda_id', SERRA);
    if (restaurada.error !== null) throw new Error(`Seed não restaurado: ${restaurada.error.message}`);
  }
  await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
});

describe('ENG-115 · T-403 · D-716 · as exceções do leitor real decidem o botão', () => {
  it('o gerente com aprovar desligado no banco não decide transferência nem ajuste de estoque', async () => {
    const sessao = await fazendaDaSessao(GERENTE_SEM_APROVAR);
    expect(motivo('transferencia', sessao)).toBe(DESLIGADO);
    expect(motivo('ajuste_estoque', sessao)).toBe(DESLIGADO);
  });

  it('o gerente sem exceção decide transferência e ajuste de estoque, mas não o abate', async () => {
    const sessao = await fazendaDaSessao(GERENTE);
    expect(motivo('transferencia', sessao)).toBeNull();
    expect(motivo('ajuste_estoque', sessao)).toBeNull();
    expect(motivo('abate', sessao)).toBe('Só o admin ou o dono decide compra, venda e abate.');
  });

  it('D-1014 · o vaqueiro com aprovar ligado no banco decide o que a exceção libera, menos a entrega', async () => {
    const sessao = await fazendaDaSessao(VAQUEIRO_COM_APROVAR);
    expect(motivo('transferencia', sessao)).toBeNull();
    expect(motivo('compra_venda', sessao)).toBeNull();
    expect(motivo('entrega', sessao)).not.toBeNull();
  });

  it('D-1043 · o vaqueiro com aprovar ligado no banco vê Aprovações no menu do PC; o capataz sem a exceção, não', async () => {
    const comAprovar = await fazendaDaSessao(VAQUEIRO_COM_APROVAR);
    const semAprovar = await fazendaDaSessao(CAPATAZ_SEM_APROVAR);
    const rotulos = (fazenda: FazendaDaPessoa) =>
      gruposDaFazenda(fazenda).flatMap(({ itens }) => itens.map(({ rotulo }) => rotulo));

    expect(areaDaFazendaLiberada(comAprovar.fazenda, 'aprovacoes')).toBe(true);
    expect(rotulos(comAprovar.fazenda)).toContain('Aprovações');
    expect(motivo('compra_venda', comAprovar)).toBeNull();
    expect(areaDaFazendaLiberada(semAprovar.fazenda, 'aprovacoes')).toBe(false);
    expect(rotulos(semAprovar.fazenda)).not.toContain('Aprovações');
  });
});
