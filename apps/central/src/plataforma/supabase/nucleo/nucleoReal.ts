import type { ComandoDeCadastrarPasto, PaginaDoCliente } from '@central/aplicacao';
import type { PastoParaInativar, Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { geradorDeIdDoAparelho } from '../../ids.ts';
import { relogioDoAparelho } from '../../relogio.ts';
import { criarAdaptadoresDoNucleo } from './adaptadoresDoNucleo.ts';
import { criarComandosDoNucleo, type ComandosDoNucleo } from './comandos.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { criarGravadorDaConfiguracao } from './gravadorDaConfiguracao.ts';
import { criarGravadorDoCalendarioSanitario } from './gravadorDoCalendarioSanitario.ts';
import { criarGravadorDosTratos } from './gravadorDosTratos.ts';
import { criarLeitorDaConfiguracao } from './leitorDaConfiguracao.ts';
import { criarLeitorDaEstrutura } from './leitorDaEstrutura.ts';
import { criarLeitorDasAcoes } from './leitorDasAcoes.ts';
import { criarLeitorDasDistribuicoes } from './leitorDasDistribuicoes.ts';
import { criarLeitorDasEntregas } from './leitorDasEntregas.ts';
import { criarLeitorDasRevisoes } from './leitorDasRevisoes.ts';
import { criarLeitorDasSugestoes } from './leitorDasSugestoes.ts';
import { criarLeitorDasVisitas } from './leitorDasVisitas.ts';
import { criarLeitorDosAlertas } from './leitorDosAlertas.ts';
import { criarLeitorDoCalendarioSanitario } from './leitorDoCalendarioSanitario.ts';
import { criarLeitorDosSaldos } from './leitorDosSaldos.ts';
import { criarLeitorDosTratos } from './leitorDosTratos.ts';
import { criarLeitorDoContrato } from './leitorDoContrato.ts';
import { criarResumoDaEntrega } from './resumoDaEntrega.ts';

export type NucleoReal = ReturnType<typeof criarNucleoReal>;

export type LeitoresReaisDaPagina = { readonly [Aba in keyof PaginaDoCliente]?: Partial<PaginaDoCliente[Aba]> };

type FalhaDoComando = {
  readonly codigo: string;
  readonly campo?: string;
  readonly nome?: string;
  readonly pastos?: ReadonlyArray<PastoParaInativar>;
};

type ComandoPelaTela<Caso> = Caso extends (pedido: infer Pedido) => unknown
  ? (pedido: Pedido) => Promise<Resultado<unknown, FalhaDoComando>>
  : never;

export type TrocarComandos<Casos extends Record<keyof ComandosDoNucleo, unknown>> = Omit<
  Casos,
  keyof ComandosDoNucleo | 'cadastrarPasto'
> & { readonly [K in Exclude<keyof ComandosDoNucleo, 'cadastrarPasto'>]: ComandoPelaTela<Casos[K]> } & {
  readonly cadastrarPasto: (
    pedido: ComandoDeCadastrarPasto,
  ) => Promise<Resultado<{ readonly pastoId: string }, FalhaDoComando>>;
};

function leitoresReaisDaPagina(cliente: ClienteSupabase): LeitoresReaisDaPagina {
  const lerFuso = criarLeitorDoFuso(cliente);
  return {
    estoque: { saldos: criarLeitorDosSaldos(cliente, relogioDoAparelho) },
    planos: {
      calendarioSanitario: criarLeitorDoCalendarioSanitario({ cliente, relogio: relogioDoAparelho, lerFuso }),
      gravacaoDoCalendarioSanitario: criarGravadorDoCalendarioSanitario(cliente),
    },
    pastagem: {
      tratos: criarLeitorDosTratos({ cliente, relogio: relogioDoAparelho, lerFuso }),
      gravacaoDosTratos: criarGravadorDosTratos(cliente),
    },
    rotina: {
      acoes: criarLeitorDasAcoes({ cliente, relogio: relogioDoAparelho, lerFuso }),
      visitas: criarLeitorDasVisitas(cliente),
      alertas: criarLeitorDosAlertas(cliente),
      revisoes: criarLeitorDasRevisoes({ cliente, relogio: relogioDoAparelho }),
      sugestoes: criarLeitorDasSugestoes(cliente),
      distribuicoes: criarLeitorDasDistribuicoes({ cliente, relogio: relogioDoAparelho }),
    },
    documentos: { entregas: criarLeitorDasEntregas({ cliente, relogio: relogioDoAparelho }) },
    cadastro: {
      configuracoes: criarLeitorDaConfiguracao(cliente),
      gravacaoDasConfiguracoes: criarGravadorDaConfiguracao(cliente, geradorDeIdDoAparelho),
      estrutura: criarLeitorDaEstrutura(cliente),
      contrato: criarLeitorDoContrato({ cliente, relogio: relogioDoAparelho }),
    },
  };
}

function criarNucleoReal(cliente: ClienteSupabase) {
  return {
    adaptadores: criarAdaptadoresDoNucleo(cliente, relogioDoAparelho),
    comandos: criarComandosDoNucleo({ cliente, ids: geradorDeIdDoAparelho }),
    resumir: criarResumoDaEntrega(cliente),
    paginaDoCliente: leitoresReaisDaPagina(cliente),
  };
}

export function nucleoReal(nucleo: 'ligada' | 'desligada', cliente: ClienteSupabase): NucleoReal | undefined {
  return nucleo === 'ligada' ? criarNucleoReal(cliente) : undefined;
}
