import type { CanalDaGestao, LeitorDaGestao } from '@central/aplicacao';
import { criarCanalDaGestaoSupabase } from './canalDaGestaoSupabase.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { criarLeitorDaGestaoSupabase } from './leitorDaGestaoSupabase.ts';

export function criarAdaptadoresDaGestaoSupabase(cliente: ClienteSupabase): {
  readonly leitor: LeitorDaGestao;
  readonly canal: CanalDaGestao;
} {
  return { leitor: criarLeitorDaGestaoSupabase(cliente), canal: criarCanalDaGestaoSupabase(cliente) };
}
