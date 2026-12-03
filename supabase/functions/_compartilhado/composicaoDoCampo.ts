import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './adaptadores/leitorDoUsuarioSupabase.ts';
import { relogioDoServidor } from './adaptadores/relogio.ts';
import { criarRepositorioDosLancamentosSupabase } from './adaptadores/repositorioDosLancamentosSupabase.ts';
import { ligarLancamentosDoCampo, type ServidorDosLancamentos } from './lancamentosDoCampo.ts';

export function comporLancamentosDoCampo(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDosLancamentos {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarLancamentosDoCampo(criarLeitorDoUsuarioSupabase(cliente), {
    lancamentos: criarRepositorioDosLancamentosSupabase(cliente),
    relogio: relogioDoServidor,
  });
}
