import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './adaptadores/leitorDoUsuarioSupabase.ts';
import { relogioDoServidor } from './adaptadores/relogio.ts';
import {
  criarRepositorioDaImplantacaoSupabase,
  criarRepositorioDasDespesasSupabase,
  criarRepositorioDosClientesNovosSupabase,
} from './adaptadores/repositoriosDoConsultorSupabase.ts';
import { ligarConsultor, type ServidorDoConsultor } from './consultor.ts';

export function comporConsultor(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDoConsultor {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarConsultor({
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    relogio: relogioDoServidor,
    despesas: criarRepositorioDasDespesasSupabase(cliente),
    clientes: criarRepositorioDosClientesNovosSupabase(cliente),
    implantacao: criarRepositorioDaImplantacaoSupabase(cliente),
  });
}
