import {
  criarExecutarComando,
  criarRegistrarNaVisita,
  type DependenciasDeRegistrarNaVisita,
  type RegistroGravado,
  type Relogio,
  type RepositorioDaGestao,
} from '@central/aplicacao';
import { esquemaDoRegistroGravado, type EsquemaDeEntrada } from '@central/contratos';
import {
  decidirAcao,
  decidirAlerta,
  decidirCarteira,
  decidirComentario,
  decidirContrato,
  decidirEquipe,
  decidirPedido,
  decidirSatisfacao,
  falha,
  sucesso,
  type AcaoDoPlano,
  type AlertaDaFazenda,
  type CarteiraDoCliente,
  type ComentarioDaAcao,
  type Contrato,
  type PedidoDeAprovacao,
  type PessoaDaFazenda,
  type RespostaDeSatisfacao,
  type Resultado,
  type UsuarioParaAutorizar,
  type Visita,
} from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import { falhaDoCasoDeUso, type ErroDoCasoDeUso } from './falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from './manipulador.ts';

export type RepositoriosDaGestao = {
  readonly acoes: RepositorioDaGestao<AcaoDoPlano>;
  readonly alertas: RepositorioDaGestao<AlertaDaFazenda>;
  readonly visitas: RepositorioDaGestao<Visita>;
  readonly pedidos: RepositorioDaGestao<PedidoDeAprovacao>;
  readonly equipe: RepositorioDaGestao<PessoaDaFazenda>;
  readonly contratos: RepositorioDaGestao<Contrato>;
  readonly satisfacao: RepositorioDaGestao<RespostaDeSatisfacao>;
  readonly carteiras: RepositorioDaGestao<CarteiraDoCliente>;
  readonly comentarios: RepositorioDaGestao<ComentarioDaAcao>;
  readonly relatorios: DependenciasDeRegistrarNaVisita['relatorios'];
  readonly lerRoteiros: DependenciasDeRegistrarNaVisita['lerRoteiros'];
};

export type DependenciasDaGestao = RepositoriosDaGestao & {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly relogio: Relogio;
};

export function ligarGestao(dependencias: DependenciasDaGestao) {
  const { relogio, lerUsuarioParaAutorizar } = dependencias;
  return {
    lerUsuarioParaAutorizar,
    executarAcao: criarExecutarComando({ repositorio: dependencias.acoes, decidir: decidirAcao, relogio }),
    executarAlerta: criarExecutarComando({ repositorio: dependencias.alertas, decidir: decidirAlerta, relogio }),
    executarVisita: criarRegistrarNaVisita(dependencias),
    executarPedido: criarExecutarComando({ repositorio: dependencias.pedidos, decidir: decidirPedido, relogio }),
    executarEquipe: criarExecutarComando({ repositorio: dependencias.equipe, decidir: decidirEquipe, relogio }),
    executarContrato: criarExecutarComando({ repositorio: dependencias.contratos, decidir: decidirContrato, relogio }),
    executarSatisfacao: criarExecutarComando({
      repositorio: dependencias.satisfacao,
      decidir: decidirSatisfacao,
      relogio,
    }),
    executarCarteira: criarExecutarComando({ repositorio: dependencias.carteiras, decidir: decidirCarteira, relogio }),
    executarComentario: criarExecutarComando({
      repositorio: dependencias.comentarios,
      decidir: decidirComentario,
      relogio,
    }),
  };
}

export type ServidorDaGestao = ReturnType<typeof ligarGestao>;

type Pedido<C> = { readonly chave: string; readonly id: string; readonly comando: C };

type FuncaoDaGestao<C> = {
  readonly nome: string;
  readonly entrada: EsquemaDeEntrada<Pedido<C>>;
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly executar: (
    pedido: Pedido<C> & { readonly autor: UsuarioParaAutorizar },
  ) => Promise<Resultado<RegistroGravado, ErroDoCasoDeUso>>;
};

export const esquemaDaRespostaDaGestao = esquemaDoRegistroGravado;

export function definirFuncaoDaGestao<C>(funcao: FuncaoDaGestao<C>): DefinicaoDaFuncao<Pedido<C>, RegistroGravado> {
  return {
    nome: funcao.nome,
    entrada: funcao.entrada,
    executar: async (pedido, { usuario }) => {
      const autor = await funcao.lerUsuarioParaAutorizar(usuario.id);
      const gravado = await funcao.executar({ ...pedido, autor });
      return gravado.ok ? sucesso(gravado.valor) : falha(falhaDoCasoDeUso(gravado.erro));
    },
  };
}
