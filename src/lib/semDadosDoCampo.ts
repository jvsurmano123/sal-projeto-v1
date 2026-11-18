import { metaSemConteudo, type MetaEscopo } from './bancoLocal';

/**
 * Regra ÚNICA de "este aparelho não tem dados do campo" para as telas que leem
 * do banco local (Campo, Pastos, seletor de pasto…):
 *  - sem pacote: só avisa sem internet (com internet o pacote está sendo baixado);
 *  - pacote gravado SEM nenhuma linha (`metaSemConteudo`): avisa mesmo com internet,
 *    porque o app não pode dizer "atualizado" com lista vazia; só espera o
 *    download em andamento terminar.
 */
export function aparelhoSemDados(p: {
  temEscopo: boolean;
  carregandoMeta: boolean;
  meta: Pick<MetaEscopo, 'contagens'> | undefined;
  online: boolean;
  atualizando?: boolean;
}): boolean {
  if (!p.temEscopo || p.carregandoMeta) return false;
  if (!p.meta) return !p.online;
  return metaSemConteudo(p.meta) && !p.atualizando;
}
