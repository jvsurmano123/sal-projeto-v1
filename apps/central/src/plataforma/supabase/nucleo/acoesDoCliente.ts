import type { Resultado } from '@central/dominio';
import { geradorDeIdDoAparelho } from '../../ids.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao, type FalhaDoComando } from './chamarFuncao.ts';

export type DadosDaNovaAcao = {
  readonly titulo: string;
  readonly detalhe: string;
  readonly prazo: string;
};

export type ComandosDaAcao = {
  readonly criar: (novaAcao: DadosDaNovaAcao) => Promise<Resultado<unknown, FalhaDoComando>>;
  readonly concluir: (acaoId: string) => Promise<Resultado<unknown, FalhaDoComando>>;
};

function chave(): string {
  return geradorDeIdDoAparelho.gerar();
}

export function criarComandosDaAcao(cliente: ClienteSupabase, fazendaId: string, usuarioId: string): ComandosDaAcao {
  return {
    criar: (novaAcao) => {
      const id = chave();
      return chamarFuncao(cliente, 'registrar-acao', {
        chave: chave(),
        id,
        comando: {
          tipo: 'criar',
          acao: {
            id,
            fazendaId,
            titulo: novaAcao.titulo,
            detalhe: novaAcao.detalhe,
            area: 'gestao',
            prioridade: 'media',
            origem: 'avulsa',
            origemId: null,
            prazo: novaAcao.prazo,
            responsavelId: usuarioId,
          },
        },
      });
    },
    concluir: (acaoId) =>
      chamarFuncao(cliente, 'registrar-acao', {
        chave: chave(),
        id: acaoId,
        comando: { tipo: 'marcar_feita' },
      }),
  };
}
