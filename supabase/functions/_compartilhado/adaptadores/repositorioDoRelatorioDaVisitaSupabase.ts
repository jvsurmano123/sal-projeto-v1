import type { RepositorioDoRelatorioDaVisita } from '@central/aplicacao';
import { esquemaDaLinhaDoRelatorioDaVisita, linhaDoRelatorioDaVisita } from '@central/contratos';
import { sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { lerFontesDoRelatorio } from './fontesDoRelatorioDaVisitaSupabase.ts';
import {
  argumentosComALinha,
  converter,
  criarConsultaDaChave,
  resultadoDaGravacao,
} from './repositoriosDaGestaoSupabase.ts';

export function criarRepositorioDoRelatorioDaVisitaSupabase(
  cliente: ClienteDoServidor,
): RepositorioDoRelatorioDaVisita {
  return {
    ler: async (visitaId) => {
      const lida = await cliente.from('relatorio_da_visita').select().eq('visita_id', visitaId).maybeSingle();
      return converter(lida, (linha) => esquemaDaLinhaDoRelatorioDaVisita.parse(linha));
    },
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) => {
      const argumentos = argumentosComALinha(gravacao, linhaDoRelatorioDaVisita(gravacao.registro));
      return resultadoDaGravacao(await cliente.rpc('guardar_relatorio_da_visita', argumentos));
    },
    lerBase: async (visitaId) => {
      const lido = await lerFontesDoRelatorio(cliente, visitaId);
      return sucesso({ visita: lido?.fontes.visita ?? null, fotos: lido?.fontes.fotos ?? [] });
    },
  };
}
