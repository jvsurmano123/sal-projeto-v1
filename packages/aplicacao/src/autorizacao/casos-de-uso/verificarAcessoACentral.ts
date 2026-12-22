import {
  decidirAcessoACentral,
  decidirSegundoFator,
  falha,
  sucesso,
  type AcessoACentral,
  type EtapaDoSegundoFator,
  type Resultado,
} from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import type {
  Autenticador,
  ConfiancaNoAparelho,
  FalhaDeConexao,
  LeitorDePapeisNaEquipeMaxima,
  SegundoFator,
} from '../portas.ts';

export type SituacaoDoAcesso =
  | AcessoACentral
  | { readonly tipo: 'sem_sessao' }
  | { readonly tipo: 'sessao_expirada' }
  | { readonly tipo: 'segundo_fator'; readonly etapa: EtapaDoSegundoFator };

export type DependenciasDeVerificarAcessoACentral = {
  readonly autenticador: Autenticador;
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
  readonly segundoFator: SegundoFator;
  readonly confianca: ConfiancaNoAparelho;
  readonly relogio: Relogio;
};

async function conferirSegundoFator(
  dependencias: DependenciasDeVerificarAcessoACentral,
  usuarioId: string,
  acesso: AcessoACentral,
): Promise<Resultado<SituacaoDoAcesso, FalhaDeConexao>> {
  if (acesso.tipo !== 'liberado') return sucesso(acesso);
  const estado = await dependencias.segundoFator.lerEstado();
  if (!estado.ok) return estado;
  const decisao = decidirSegundoFator({
    temAutenticadorConfirmado: estado.valor.fatorConfirmadoId !== undefined,
    confirmadoEm: estado.valor.confirmadoEm,
    confiarNoAparelhoAte: dependencias.confianca.lerConfiarAte(usuarioId),
    agora: dependencias.relogio.agora(),
  });
  return sucesso(decisao.tipo === 'confirmado' ? acesso : { tipo: 'segundo_fator', etapa: decisao.etapa });
}

export function criarVerificarAcessoACentral(dependencias: DependenciasDeVerificarAcessoACentral) {
  return async function verificarAcessoACentral(): Promise<Resultado<SituacaoDoAcesso, FalhaDeConexao>> {
    const estado = await dependencias.autenticador.lerSessao();
    switch (estado.tipo) {
      case 'sem_sessao':
        return sucesso({ tipo: 'sem_sessao' });
      case 'expirada':
        return sucesso({ tipo: 'sessao_expirada' });
      case 'sem_conexao':
        return falha({ codigo: 'sem_conexao' });
      case 'ativa': {
        const papeis = await dependencias.papeis.lerPapeisAtivos(estado.sessao.usuarioId);
        if (!papeis.ok) return papeis;
        return conferirSegundoFator(dependencias, estado.sessao.usuarioId, decidirAcessoACentral(papeis.valor));
      }
    }
  };
}
