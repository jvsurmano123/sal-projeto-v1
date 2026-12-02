import { decidirAcessoACentral, sucesso, type AcessoACentral, type Resultado } from '@central/dominio';
import type { Autenticador, ErroDeEntrarComEmail, LeitorDePapeisNaEquipeMaxima } from '../portas.ts';

export type ComandoDeEntrar = {
  readonly email: string;
  readonly senha: string;
};

export type DependenciasDeEntrarNaCentral = {
  readonly autenticador: Autenticador;
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
};

export function criarEntrarNaCentral(dependencias: DependenciasDeEntrarNaCentral) {
  return async function entrarNaCentral(
    comando: ComandoDeEntrar,
  ): Promise<Resultado<AcessoACentral, ErroDeEntrarComEmail>> {
    const sessao = await dependencias.autenticador.entrarComEmail(comando.email.trim(), comando.senha);
    if (!sessao.ok) {
      return sessao;
    }
    const papeis = await dependencias.papeis.lerPapeisAtivos(sessao.valor.usuarioId);
    if (!papeis.ok) {
      return papeis;
    }
    return sucesso(decidirAcessoACentral(papeis.valor));
  };
}
