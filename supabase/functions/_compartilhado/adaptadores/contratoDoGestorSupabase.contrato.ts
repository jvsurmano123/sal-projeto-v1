import assert from 'node:assert/strict';
import { decidirContrato, type UsuarioParaAutorizar } from '@central/dominio';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarCadastro, criarUsuario } from './motorDeDerivadosSupabase.fixtures.ts';
import { criarRepositorioDosContratosSupabase } from './repositoriosDaGestaoSupabase.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const CHAVE_ANONIMA = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

const CENARIO = {
  cliente: 'd1038000-0000-4000-8000-0000000000c1',
  fazenda: 'd1038000-0000-4000-8000-0000000000f1',
  contrato: 'd1038000-0000-4000-8000-0000000000a1',
} as const;

const RELOGIO = { agora: () => '2026-12-15T12:00:00.000Z' } as const;

const GESTOR: UsuarioParaAutorizar = {
  id: 'gestor-do-contrato',
  equipeMaxima: ['gestor'],
  vinculos: [{ papel: 'gestor_regiao', fazendaId: CENARIO.fazenda }],
};

function exigir(erro: { readonly message: string } | null): void {
  if (erro !== null) throw new Error(`Contrato do gestor: ${erro.message}`);
}

async function criarContrato(cliente: ClienteDoServidor): Promise<void> {
  await criarCadastro(cliente, {
    cliente: CENARIO.cliente,
    fazenda: CENARIO.fazenda,
    cpf: '10000000038',
    nome: 'Fazenda do contrato do gestor',
  });
  const { error } = await cliente.from('contrato').insert({
    id: CENARIO.contrato,
    cliente_id: CENARIO.cliente,
    versao: 1,
    inicio: '2026-01-15',
    fim: '2027-01-15',
    renovacao: 'manual',
    situacao: 'vigente',
    fazendas: [{ fazendaId: CENARIO.fazenda, frequencia: 'mensal' }],
  });
  exigir(error);
}

async function criarContratoComValor(cliente: ClienteDoServidor): Promise<void> {
  await criarContrato(cliente);
  const autor = await criarUsuario(cliente, { email: 'diretoria-do-contrato@contrato.teste', nome: 'Diretoria' });
  const { error } = await cliente.from('contrato_valor').insert({
    contrato_id: CENARIO.contrato,
    cliente_id: CENARIO.cliente,
    contrato_versao: 1,
    mensalidade: 9800,
    autor_id: autor,
    vigente_desde: '2026-01-15',
  });
  exigir(error);
}

Deno.test({
  name: 'D-1038 · a gerir-contrato lê o valor vigente pelo servidor e a renovação do gestor o mantém',
  ignore: URL === '' || CHAVE === '' || CHAVE_ANONIMA === '',
  async fn(t) {
    const servidor = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    await criarContratoComValor(servidor);

    await t.step('pelo service_role, o repositório lê a mensalidade vigente que o gestor não vê', async () => {
      const lido = await criarRepositorioDosContratosSupabase(servidor).ler(CENARIO.contrato);
      assert.ok(lido.ok && lido.valor !== null, 'o contrato não voltou pelo servidor');
      assert.equal(lido.valor.mensalidade, 9800);

      const renovado = decidirContrato(
        lido.valor,
        { tipo: 'renovar', fim: '2028-01-15' },
        { autor: GESTOR, agora: RELOGIO.agora() },
      );
      assert.ok(renovado.ok, 'a renovação do gestor foi recusada');
      assert.equal(renovado.valor.mensalidade, 9800);
    });

    await t.step('sem o service_role, o valor não volta: a renovação perderia a mensalidade', async () => {
      const semServico = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE_ANONIMA });
      const lido = await criarRepositorioDosContratosSupabase(semServico).ler(CENARIO.contrato);
      assert.notEqual(lido.ok ? lido.valor?.mensalidade : null, 9800);
    });
  },
});
