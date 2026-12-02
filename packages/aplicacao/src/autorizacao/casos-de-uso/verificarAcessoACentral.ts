import { decidirAcessoACentral, sucesso, type AcessoACentral, type Resultado } from '@central/dominio';
import type { Autenticador, FalhaDeConexao, LeitorDePapeisNaEquipeMaxima } from '../portas.ts';

export type SituacaoDoAcesso = AcessoACentral | { readonly tipo: 'sem_sessao' } | { readonly tipo: 'sessao_expirada' };

export type DependenciasDeVerificarAcessoACentral = {
  readonly autenticador: Autenticador;
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
};

export function criarVerificarAcessoACentral(dependencias: DependenciasDeVerificarAcessoACentral) {
  return async function verificarAcessoACentral(): Promise<Resultado<SituacaoDoAcesso, FalhaDeConexao>> {
    const estado = await dependencias.autenticador.lerSessao();
    switch (estado.tipo) {
      case 'sem_sessao':
        return sucesso({ tipo: 'sem_sessao' });
      case 'expirada':
        return sucesso({ tipo: 'sessao_expirada' });
      case 'ativa': {
        const papeis = await dependencias.papeis.lerPapeisAtivos(estado.sessao.usuarioId);
        return papeis.ok ? sucesso(decidirAcessoACentral(papeis.valor)) : papeis;
      }
    }
  };
}
