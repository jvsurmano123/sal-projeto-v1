import { describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../../scripts/semear-banco.mjs';
import { relogioDoAparelho } from '../../relogio';
import { criarClienteSupabase, type ClienteSupabase } from '../clienteSupabase';
import { criarLeitorDoPbc } from './leitorDoPbc';

const FAZENDA = '5eed0003-0000-4000-8000-000000000001';
const SEM_ACESSO = {
  ok: false,
  erro: { codigo: 'indisponivel', motivo: 'Seu acesso não inclui o PBC desta fazenda.' },
};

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

describe('ENG-115 · o PBC pelo leitor real no banco do CI', () => {
  it('D-1009 · o admin recebe o PBC e o capataz não recebe nada', async () => {
    const pbcDoAdmin = criarLeitorDoPbc({
      cliente: await entrarComo('admin@serradourada.test'),
      relogio: relogioDoAparelho,
    });
    const pbcDoCapataz = criarLeitorDoPbc({
      cliente: await entrarComo('capataz@serradourada.test'),
      relogio: relogioDoAparelho,
    });

    const doAdmin = await pbcDoAdmin(FAZENDA);
    expect(doAdmin.ok).toBe(true);

    expect(await pbcDoCapataz(FAZENDA)).toEqual(SEM_ACESSO);
  });

  it('D-716 · o gerente com ver_pbc desligado recebe a recusa do PBC, e não uma falha qualquer', async () => {
    const pbcDoGerente = criarLeitorDoPbc({
      cliente: await entrarComo('gerente-sem-pbc@serradourada.test'),
      relogio: relogioDoAparelho,
    });

    expect(await pbcDoGerente(FAZENDA)).toEqual(SEM_ACESSO);
  });
});
