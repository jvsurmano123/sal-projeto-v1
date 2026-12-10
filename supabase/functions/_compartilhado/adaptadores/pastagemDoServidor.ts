import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { criarLeitorDePastagemSupabase, criarLeitorDeRebanhoSupabase } from './leitoresDoNucleoSupabase.ts';
import { relogioDoServidor } from './relogio.ts';
import { criarRepositorioDaPastagemExtraSupabase } from './repositorioDaPastagemExtraSupabase.ts';
import { criarLeitorDosRetirosSupabase, criarRepositorioDePastosSupabase } from './repositorioDePastosSupabase.ts';
import { ligarCadastroDosPastos, type ServidorDoCadastroDosPastos } from '../cadastroDosPastos.ts';
import { ligarCasosDeUsoDaPastagemExtra, type ServidorDaPastagemExtra } from '../pastagemExtra.ts';

export function comporCadastroDosPastos(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDoCadastroDosPastos {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarCadastroDosPastos(criarLeitorDoUsuarioSupabase(cliente), {
    pastagem: criarLeitorDePastagemSupabase(cliente),
    cadastro: criarLeitorDosRetirosSupabase(cliente),
    rebanho: criarLeitorDeRebanhoSupabase(cliente),
    relogio: relogioDoServidor,
    pastosDoModo: (modo) => criarRepositorioDePastosSupabase(cliente, modo),
  });
}

export function comporPastagemExtra(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDaPastagemExtra {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    casosDeUsoDoComando: () =>
      ligarCasosDeUsoDaPastagemExtra({ gravacao: criarRepositorioDaPastagemExtraSupabase(cliente) }),
  };
}
