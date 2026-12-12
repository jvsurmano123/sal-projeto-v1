import { ligarPdfDosContratos, type ServidorDoPdfDosContratos } from '../pdfDosContratos.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarArquivoDosContratosSupabase } from './arquivoDosContratosSupabase.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { criarRepositorioDosContratosSupabase } from './repositoriosDaGestaoSupabase.ts';

export function comporPdfDosContratos(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDoPdfDosContratos {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarPdfDosContratos(
    criarLeitorDoUsuarioSupabase(cliente),
    criarRepositorioDosContratosSupabase(cliente),
    criarArquivoDosContratosSupabase(cliente),
  );
}
