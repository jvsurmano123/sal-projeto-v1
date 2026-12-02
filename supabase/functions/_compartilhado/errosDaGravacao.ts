import { falha, type Resultado } from '@central/dominio';
import { falhaDoCasoDeUso } from './falhaDoCasoDeUso.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from './resposta.ts';

export class ConflitoDeVersaoNoBanco extends Error {
  constructor() {
    super('a versão do documento mudou durante a publicação');
    this.name = 'ConflitoDeVersaoNoBanco';
  }
}

export type MotivoDoRecalculo = { readonly codigo: string };

export class RecalculoRecusado extends Error {
  readonly motivo: MotivoDoRecalculo;

  constructor(motivo: MotivoDoRecalculo) {
    super(`o domínio recusou o recálculo do documento: ${motivo.codigo}`);
    this.name = 'RecalculoRecusado';
    this.motivo = motivo;
  }
}

export type MotivoDaRecusaNoBanco = 'documento_requer_aprovacao' | 'documento_travado' | 'documento_nao_encontrado';

export class PublicacaoRecusadaNoBanco extends Error {
  readonly motivo: MotivoDaRecusaNoBanco;

  constructor(motivo: MotivoDaRecusaNoBanco) {
    super(`o banco recusou a publicação: ${motivo}`);
    this.name = 'PublicacaoRecusadaNoBanco';
    this.motivo = motivo;
  }
}

export const VERSAO_DESATUALIZADA = { codigo: 'versao_desatualizada', campo: 'versaoEsperada' } as const;

export async function comErrosDaGravacao<Saida>(
  executar: () => Promise<Resultado<Saida, FalhaNaFuncao>>,
): Promise<Resultado<Saida, FalhaNaFuncao>> {
  try {
    return await executar();
  } catch (erro) {
    if (erro instanceof ConflitoDeVersaoNoBanco)
      return falha(falhaNaFuncao('conflito_de_versao', VERSAO_DESATUALIZADA));
    if (erro instanceof RecalculoRecusado) return falha(falhaDoCasoDeUso(erro.motivo));
    if (erro instanceof PublicacaoRecusadaNoBanco) return falha(falhaDoCasoDeUso({ codigo: erro.motivo }));
    throw erro;
  }
}
