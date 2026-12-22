import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { relogioDoServidor } from './relogio.ts';
import {
  criarRepositorioDaEquipeSupabase,
  criarRepositorioDasAcoesSupabase,
  criarRepositorioDasVisitasSupabase,
  criarRepositorioDosAlertasSupabase,
  criarRepositorioDosComentariosSupabase,
  criarRepositorioDosContratosSupabase,
  criarRepositorioDosPedidosSupabase,
} from './repositoriosDaGestaoSupabase.ts';
import {
  criarRepositorioDaCarteiraSupabase,
  criarRepositorioDaSatisfacaoSupabase,
} from './repositoriosDaGestaoRegionalSupabase.ts';
import { criarRepositorioDoRelatorioDaVisitaSupabase } from './repositorioDoRelatorioDaVisitaSupabase.ts';
import { lerRoteirosPublicados } from './versoesDoRoteiroSupabase.ts';
import { ligarGestao, type ServidorDaGestao } from '../gestao.ts';

export function comporGestao(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDaGestao {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarGestao({
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    relogio: relogioDoServidor,
    acoes: criarRepositorioDasAcoesSupabase(cliente),
    alertas: criarRepositorioDosAlertasSupabase(cliente),
    visitas: criarRepositorioDasVisitasSupabase(cliente),
    pedidos: criarRepositorioDosPedidosSupabase(cliente),
    equipe: criarRepositorioDaEquipeSupabase(cliente),
    contratos: criarRepositorioDosContratosSupabase(cliente),
    satisfacao: criarRepositorioDaSatisfacaoSupabase(cliente),
    carteiras: criarRepositorioDaCarteiraSupabase(cliente, relogioDoServidor),
    comentarios: criarRepositorioDosComentariosSupabase(cliente),
    relatorios: criarRepositorioDoRelatorioDaVisitaSupabase(cliente),
    lerRoteiros: () => lerRoteirosPublicados(cliente),
  });
}
