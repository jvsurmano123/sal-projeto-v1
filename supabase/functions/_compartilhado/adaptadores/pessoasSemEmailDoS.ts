import { criarGerarNovaSenhaProvisoria, criarPessoaSemEmail, criarPrimeiroAcesso } from '@central/aplicacao';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDeLogin, criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarCofreDeCredenciaisDoServidor } from './credenciaisDoS.ts';
import { criarContasDaPessoaSemEmailSupabase } from './contasDaPessoaSemEmailSupabase.ts';
import { criarRepositorioDePessoasSemEmailSupabase } from './pessoasSemEmailSupabase.ts';
import { relogioDoServidor } from './relogio.ts';

export function comporPessoasSemEmail(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()) {
  const cliente = criarClienteDoServidor(ambiente);
  const pessoas = criarRepositorioDePessoasSemEmailSupabase(cliente);
  const contas = criarContasDaPessoaSemEmailSupabase(cliente, () => criarClienteDeLogin(ambiente));
  const cofre = criarCofreDeCredenciaisDoServidor(ambiente.chaveDeServico);
  const relogio = relogioDoServidor;

  return {
    criarPessoa: criarPessoaSemEmail({ pessoas, contas, cofre, relogio }),
    primeiroAcesso: criarPrimeiroAcesso({
      decisor: pessoas,
      pessoas,
      contas,
      cofre,
      notificador: pessoas,
      relogio,
    }),
    novaSenhaProvisoria: criarGerarNovaSenhaProvisoria({ pessoas, contas, cofre, relogio }),
    resumirRede: cofre.resumirRede,
  };
}

export type ServidorDePessoasSemEmail = ReturnType<typeof comporPessoasSemEmail>;
