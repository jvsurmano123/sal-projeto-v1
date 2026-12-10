import type { Relogio } from '@central/aplicacao';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDaFazendaDoMotorSupabase } from './leitorDaFazendaDoMotorSupabase.ts';
import { criarLeitorDaSaudeDoMotorSupabase } from './leitorDaSaudeDoMotorSupabase.ts';
import { criarRepositorioDaSaudeSupabase } from './repositorioDaSaudeSupabase.ts';
import { criarLeitorDoNpsSupabase } from './leitorDoNpsSupabase.ts';
import { criarRepositorioDosAlertasDoMotorSupabase } from './repositorioDosAlertasDoMotorSupabase.ts';
import { criarRepositorioDosFatosDeAvisoSupabase } from './repositorioDosFatosDeAvisoSupabase.ts';
import { relogioDoServidor } from './relogio.ts';
import { ligarMotorDeDerivados, type ServidorDoMotorDeDerivados } from '../motorDeDerivados.ts';

export function comporMotorDeDerivados(
  ambiente: Pick<AmbienteDoServidor, 'urlDoSupabase' | 'chaveDeServico'> = lerAmbienteDoServidor(),
  relogio: Relogio = relogioDoServidor,
): ServidorDoMotorDeDerivados {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarMotorDeDerivados(ambiente.chaveDeServico, {
    fazenda: criarLeitorDaFazendaDoMotorSupabase(cliente),
    alertas: criarRepositorioDosAlertasDoMotorSupabase(cliente),
    fatos: criarRepositorioDosFatosDeAvisoSupabase(cliente),
    nps: criarLeitorDoNpsSupabase(cliente),
    saude: {
      fonte: criarLeitorDaSaudeDoMotorSupabase(cliente),
      registro: criarRepositorioDaSaudeSupabase(cliente),
    },
    relogio,
  });
}
