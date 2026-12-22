import { ligarFotosDoRelatorio, type ServidorDasFotosDoRelatorio } from '../fotosDoRelatorio.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarFotosDoRelatorioSupabase } from './fotosDoRelatorioDaVisitaSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { criarRepositorioDoRelatorioDaVisitaSupabase } from './repositorioDoRelatorioDaVisitaSupabase.ts';

export function comporFotosDoRelatorio(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDasFotosDoRelatorio {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarFotosDoRelatorio(criarLeitorDoUsuarioSupabase(cliente), {
    relatorios: criarRepositorioDoRelatorioDaVisitaSupabase(cliente),
    cofre: criarFotosDoRelatorioSupabase(cliente),
  });
}
