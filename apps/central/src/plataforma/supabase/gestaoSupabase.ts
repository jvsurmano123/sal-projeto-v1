import type { CanalDaGestao, LeitorDaGestao, Relogio } from '@central/aplicacao';
import { criarCanalDaGestaoSupabase } from './canalDaGestaoSupabase.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { lerDiasDoAvisoDeRenovacao } from './avisoDeRenovacaoSupabase.ts';
import { criarLeitorDaGestaoSupabase } from './leitorDaGestaoSupabase.ts';
import { criarLeitorDoRelatorioDaVisitaSupabase } from './leitorDoRelatorioDaVisitaSupabase.ts';
import { lerSociosDaFazenda } from './sociosDaFazendaSupabase.ts';

export function criarAdaptadoresDaGestaoSupabase(
  cliente: ClienteSupabase,
  relogio: Relogio,
): {
  readonly leitor: LeitorDaGestao;
  readonly canal: CanalDaGestao;
} {
  return {
    leitor: {
      ...criarLeitorDaGestaoSupabase(cliente, relogio),
      lerDiasDoAvisoDeRenovacao: lerDiasDoAvisoDeRenovacao(cliente),
      lerSociosDaFazenda: lerSociosDaFazenda(cliente),
      ...criarLeitorDoRelatorioDaVisitaSupabase(cliente),
    },
    canal: criarCanalDaGestaoSupabase(cliente),
  };
}
