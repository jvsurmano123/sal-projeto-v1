import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { criarRepositorioDeRegioesSupabase } from './regioesSupabase.ts';
import { ligarRegioes, type ServidorDasRegioes } from '../regioes.ts';

export function comporRegioes(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasRegioes {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarRegioes({
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    regioes: criarRepositorioDeRegioesSupabase(cliente),
  });
}
