import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRepositorioDaEquipeMaximaSupabase, criarSessoesDoAuthHttp } from './equipeMaximaSupabase.ts';
import { ligarEquipeMaxima, type ServidorDaEquipeMaxima } from '../equipeMaxima.ts';

export function comporEquipeMaxima(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDaEquipeMaxima {
  return ligarEquipeMaxima({
    equipe: criarRepositorioDaEquipeMaximaSupabase(criarClienteDoServidor(ambiente)),
    sessoes: criarSessoesDoAuthHttp(ambiente),
  });
}
