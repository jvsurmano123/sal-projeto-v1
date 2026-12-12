import type { DadosDoPbcDaTelaDeVisao, GeradorDeId, GravadorDoPbc } from '@central/aplicacao';
import { esquemaDaNotaDoPbcRegistrada, esquemaDoPbcEmPdf, type PbcParaPdf } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { geradorDeIdDoAparelho } from '../../ids.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from './chamarFuncao.ts';
import { notaDaTela } from './registrosDoPbc.ts';

const TAMANHO_CURTO = 200;
const TAMANHO_LIVRE = 400;

function curto(texto: string): string {
  const aparado = texto.trim().slice(0, TAMANHO_CURTO);
  return aparado === '' ? '—' : aparado;
}

function opcional(texto: string | null): string | null {
  if (texto === null || texto.trim() === '') return null;
  return texto.trim().slice(0, TAMANHO_CURTO);
}

export function pbcParaPdf(pbc: DadosDoPbcDaTelaDeVisao, visao: 'equipe' | 'cliente'): PbcParaPdf {
  return {
    periodo: curto(pbc.periodo),
    indiceDeExecucao: {
      valor: Math.min(100, Math.max(0, pbc.indiceDeExecucao.valor)),
      palavra: curto(pbc.indiceDeExecucao.palavra),
      composicao: pbc.indiceDeExecucao.composicao.slice(0, TAMANHO_LIVRE),
    },
    antesEDepois: {
      linhaDeBase: curto(pbc.antesEDepois.linhaDeBase),
      itens: pbc.antesEDepois.itens.slice(0, 12).map((item) => ({
        rotulo: curto(item.rotulo),
        antes: curto(item.antes),
        agora: curto(item.agora),
        unidade: item.unidade.slice(0, 40),
        variacao: item.variacao.slice(0, 40),
      })),
    },
    blocos: pbc.blocos.slice(0, 8).map((bloco) => ({
      titulo: curto(bloco.titulo),
      numeros: bloco.numeros
        .flatMap((numero) => {
          if (visao === 'equipe' || numero.emReais === 'nao') return [numero];
          return numero.semReais === null ? [] : [numero.semReais];
        })
        .slice(0, 12)
        .map((numero) => ({
          rotulo: curto(numero.rotulo),
          valor: curto(numero.valor),
          unidade: opcional(numero.unidade),
          detalhe: numero.detalhe === null ? null : numero.detalhe.slice(0, TAMANHO_LIVRE),
          emReais: numero.emReais,
        })),
    })),
  };
}

export function criarGravadorDoPbc(cliente: ClienteSupabase, ids: GeradorDeId = geradorDeIdDoAparelho): GravadorDoPbc {
  return {
    registrarNota: async ({ fazendaId, indicador, texto, visibilidade }) => {
      const chamada = await chamarFuncao(cliente, 'registrar-nota-do-pbc', {
        chave: ids.gerar(),
        fazendaId,
        indicador,
        texto,
        visibilidade,
      });
      if (!chamada.ok) return chamada;
      const lida = esquemaDaNotaDoPbcRegistrada.safeParse(chamada.valor);
      if (!lida.success) return falha({ codigo: 'falha_no_servidor' });
      return sucesso(
        notaDaTela({
          id: lida.data.id,
          texto: lida.data.texto,
          visibilidade: lida.data.visibilidade,
          autor_nome: lida.data.autor,
          criado_em: lida.data.registradaEm,
        }),
      );
    },
    exportarPdf: async ({ fazendaId, visao, pbc }) => {
      const chamada = await chamarFuncao(cliente, 'exportar-pbc', { fazendaId, visao, pbc: pbcParaPdf(pbc, visao) });
      if (!chamada.ok) return chamada;
      const lida = esquemaDoPbcEmPdf.safeParse(chamada.valor);
      if (!lida.success) return falha({ codigo: 'falha_no_servidor' });
      return sucesso(lida.data);
    },
  };
}
