import { beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../scripts/semear-banco.mjs';
import { relogioDoAparelho } from '../relogio';
import { criarClienteSupabase, type ClienteSupabase } from './clienteSupabase';
import { criarLeitorDaRegiaoSupabase } from './leitorDaRegiaoSupabase';

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error(`O teste de integração precisa de ${nome} do Supabase local (pnpm -s banco:status -o env).`);
  }
  return valor;
}

async function entrarComo(email: string): Promise<ClienteSupabase> {
  const cliente = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
  const { error } = await cliente.auth.signInWithPassword({ email, password: SENHA_LOCAL_DO_SEED });
  if (error !== null) throw new Error(`Não entrou como ${email}: ${error.message}`);
  return cliente;
}

let gestor: ClienteSupabase;

beforeAll(async () => {
  gestor = await entrarComo('gestor@maxima.test');
});

describe('D-740 · leitura da região no Supabase local', () => {
  it('sem o segundo fator, o gestor não lê nome da equipe, cliente nem região', async () => {
    const leitor = criarLeitorDaRegiaoSupabase(gestor, relogioDoAparelho);
    const [equipe, carteira] = await Promise.all([leitor.lerEquipe(), leitor.lerCarteiraDaRegiao()]);
    expect(equipe.ok && equipe.valor.consultores.map(({ nome }) => nome)).not.toContain('Rafael Moreira Castro');
    expect(carteira.ok && carteira.valor.clientes).toEqual([]);
  });
});
