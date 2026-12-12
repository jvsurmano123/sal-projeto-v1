import type { AdaptadoresDoReportarProblema } from '../funcionalidades/reportar-problema/portas.ts';
import { criarCapturaDaTela } from './capturaDaTela.ts';
import { criarLeitorDosDadosTecnicos } from './dadosTecnicosDoAparelho.ts';
import { ultimoErroDoAparelho } from './rastreio/ultimoErro.ts';
import { criarCanalDoChamadoSupabase } from './supabase/chamadoSupabase.ts';
import type { ClienteSupabase } from './supabase/clienteSupabase.ts';

export { reportarProblemaIndisponivel } from './indisponivel/reportarProblema.ts';

export function criarReportarProblemaNoNavegador(
  cliente: ClienteSupabase,
  janela: Window,
  versao: string,
): AdaptadoresDoReportarProblema {
  return {
    aparelho: {
      capturarTela: criarCapturaDaTela(janela),
      lerDadosTecnicos: criarLeitorDosDadosTecnicos(janela, { versao, ultimoErro: ultimoErroDoAparelho.ler }),
    },
    canal: criarCanalDoChamadoSupabase(cliente),
  };
}
