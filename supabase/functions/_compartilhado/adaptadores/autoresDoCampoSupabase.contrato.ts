import assert from 'node:assert/strict';
import { casosDoContratoDeAutoresDoCampo } from '@central/aplicacao/testes/contratoDeAutoresDoCampo.ts';
import { criarAutoresDoCampoSupabase } from './autoresDoCampoSupabase.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const PREFIXO = 'autor-contrato';
function senhaAleatoria(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const SENHA = senhaAleatoria();
let contador = 0;

function novoId(): string {
  contador += 1;
  return `a9980000-0000-4000-8000-${String(contador).padStart(12, '0')}`;
}
const CLIENTE = 'a9950000-0000-4000-8000-000000000001';
const FAZENDA = 'a9950000-0000-4000-8000-000000000002';
const OUTRA_FAZENDA = 'a9950000-0000-4000-8000-000000000003';

type Cliente = ReturnType<typeof criarClienteDoServidor>;

function exigir(erro: { readonly message: string } | null): void {
  if (erro !== null) throw new Error(`Contrato de autores: ${erro.message}`);
}

async function criarUsuario(cliente: Cliente, sufixo: string): Promise<string> {
  const email = `${PREFIXO}-${sufixo}@contrato.teste`;
  const { data, error } = await cliente.auth.admin.createUser({
    email,
    password: SENHA,
    email_confirm: true,
  });
  exigir(error);
  if (data.user === null) throw new Error('Contrato de autores: a conta não voltou');
  const { error: erroDoUsuario } = await cliente.from('usuario').insert({
    id: data.user.id,
    nome: `Autor ${sufixo}`,
    email,
    tipo: 'fazenda',
    ativo: sufixo !== 'inativo' && sufixo !== 'inativo-sem-vinculo',
  });
  exigir(erroDoUsuario);
  return data.user.id;
}

async function criarCadastro(cliente: Cliente): Promise<void> {
  const { error: erroDoCliente } = await cliente
    .from('cliente')
    .insert({ id: CLIENTE, nome: 'Cliente do contrato', cpf_cnpj: '48370521000191', tipo_pessoa: 'juridica' });
  if (erroDoCliente !== null && !erroDoCliente.message.includes('duplicate')) exigir(erroDoCliente);
  const fazendas = [
    { id: FAZENDA, cliente_id: CLIENTE, nome: 'Fazenda do contrato', uf: 'MT', fuso: 'America/Cuiaba' },
    { id: OUTRA_FAZENDA, cliente_id: CLIENTE, nome: 'Outra fazenda do contrato', uf: 'MT', fuso: 'America/Cuiaba' },
  ];
  for (const fazenda of fazendas) {
    const { error: erroDaFazenda } = await cliente.from('fazenda').insert(fazenda);
    if (erroDaFazenda !== null && !erroDaFazenda.message.includes('duplicate')) exigir(erroDaFazenda);
  }
}

async function criarVinculos(
  cliente: Cliente,
  contas: { readonly ativo: string; readonly inativo: string },
): Promise<void> {
  const vinculos = [contas.ativo, contas.inativo].map((usuarioId) => ({
    id: novoId(),
    usuario_id: usuarioId,
    fazenda_id: FAZENDA,
    papel_vinculo: 'usuario_fazenda',
    origem: 'usuario_fazenda',
  }));
  const { error: erroDosVinculos } = await cliente.from('vinculo_fazenda').insert(vinculos);
  exigir(erroDosVinculos);

  const perfis = [
    { usuarioId: contas.ativo, ativo: true },
    { usuarioId: contas.inativo, ativo: false },
  ].map(({ usuarioId, ativo }) => ({
    id: novoId(),
    usuario_id: usuarioId,
    fazenda_id: FAZENDA,
    perfil: 'vaqueiro',
    retiros: [],
    ativo,
  }));
  const { error: erroDosPerfis } = await cliente.from('usuario_fazenda').insert(perfis);
  exigir(erroDosPerfis);
}

async function criarVinculoInativoComOutraAtiva(cliente: Cliente, usuarioId: string): Promise<void> {
  const vinculos = [FAZENDA, OUTRA_FAZENDA].map((fazendaId) => ({
    id: novoId(),
    usuario_id: usuarioId,
    fazenda_id: fazendaId,
    papel_vinculo: 'usuario_fazenda',
    origem: 'usuario_fazenda',
  }));
  const { error: erroDosVinculos } = await cliente.from('vinculo_fazenda').insert(vinculos);
  exigir(erroDosVinculos);
  const perfis = [
    { fazenda_id: FAZENDA, ativo: false },
    { fazenda_id: OUTRA_FAZENDA, ativo: true },
  ].map(({ fazenda_id, ativo }) => ({
    id: novoId(),
    usuario_id: usuarioId,
    fazenda_id,
    perfil: 'vaqueiro',
    retiros: [],
    ativo,
  }));
  const { error: erroDosPerfis } = await cliente.from('usuario_fazenda').insert(perfis);
  exigir(erroDosPerfis);
}

async function criarFixtures(cliente: Cliente) {
  await criarCadastro(cliente);
  const ativo = await criarUsuario(cliente, 'ativo');
  const ativoComVinculoInativo = await criarUsuario(cliente, 'ativo-vinculo-inativo');
  const inativo = await criarUsuario(cliente, 'inativo');
  const inativoSemVinculo = await criarUsuario(cliente, 'inativo-sem-vinculo');
  await criarVinculos(cliente, { ativo, inativo });
  await criarVinculoInativoComOutraAtiva(cliente, ativoComVinculoInativo);
  return { ativo, ativoComVinculoInativo, inativo, inativoSemVinculo, inexistente: novoId() };
}

Deno.test({
  name: 'ENG-223 · autores do campo no Supabase cumprem o contrato da porta',
  ignore: URL === '' || CHAVE === '',
  async fn(t) {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    const ids = await criarFixtures(cliente);
    const cenario = {
      fazendaId: FAZENDA,
      aparelhoId: `${PREFIXO}-aparelho`,
      segredoHash: 'a'.repeat(64),
      ativoComVinculo: ids.ativo,
      ativoComVinculoInativo: ids.ativoComVinculoInativo,
      inativoComVinculo: ids.inativo,
      inativoSemVinculo: ids.inativoSemVinculo,
      inexistente: ids.inexistente,
    };

    for (const caso of casosDoContratoDeAutoresDoCampo(() => criarAutoresDoCampoSupabase(cliente), cenario)) {
      await t.step(caso.nome, caso.verificar);
    }
    assert.ok(ids.ativo.length > 0);
  },
});
