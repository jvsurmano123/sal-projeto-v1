import type { CanalDaGestao, LeitorDaGestao, Relogio } from '@central/aplicacao';
import { criarCanalDaGestaoSupabase } from './canalDaGestaoSupabase.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { criarLeitorDaGestaoSupabase } from './leitorDaGestaoSupabase.ts';

export function criarAdaptadoresDaGestaoSupabase(
  cliente: ClienteSupabase,
  relogio: Relogio,
): {
  readonly leitor: LeitorDaGestao;
  readonly canal: CanalDaGestao;
} {
  return { leitor: criarLeitorDaGestaoSupabase(cliente, relogio), canal: criarCanalDaGestaoSupabase(cliente) };
}
