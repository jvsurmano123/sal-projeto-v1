import {
  conteudoVazioDoPadrao,
  ErroInterno,
  validarPadraoDocumental,
  versaoVigente,
  type ConteudoDoPadraoDocumental,
  type ConteudoDoTipo,
  type DocumentoDoPadraoDocumental,
  type ErroDoPadraoDocumental,
  type TipoDePadraoDocumental,
} from '@central/dominio';
import { textoDoDia } from '../../comum';
import type { DocumentoDoPadrao } from '../tipos.ts';

export type PadraoNaTela<C> = {
  readonly documento: DocumentoDoPadrao;
  readonly publicado: C | null;
  readonly inicial: C;
};

function doTipo<T extends TipoDePadraoDocumental>(
  tipo: T,
  conteudo: ConteudoDoPadraoDocumental,
): conteudo is ConteudoDoTipo<T> {
  return conteudo.tipo === tipo;
}

function doTipoOuNulo<T extends TipoDePadraoDocumental>(
  tipo: T,
  conteudo: ConteudoDoPadraoDocumental | undefined,
): ConteudoDoTipo<T> | null {
  return conteudo !== undefined && doTipo(tipo, conteudo) ? conteudo : null;
}

function documentoDaTela(documento: DocumentoDoPadraoDocumental | null): DocumentoDoPadrao {
  const vigente = documento === null ? undefined : versaoVigente(documento);
  const emRascunho = documento?.rascunho !== null && documento?.rascunho !== undefined;
  if (vigente === undefined) {
    const modoInicial = emRascunho ? 'rascunho' : 'publicado';
    return { versaoPublicada: 0, baseadoEm: 'nenhuma versão', modoInicial, alteracoesIniciais: 0, detalhe: '' };
  }
  const dia = textoDoDia(vigente.vigenteDesde);
  return {
    versaoPublicada: vigente.numero,
    baseadoEm: `v${String(vigente.numero)} (publicada ${dia})`,
    modoInicial: emRascunho ? 'rascunho' : 'publicado',
    alteracoesIniciais: 0,
    detalhe: `em uso desde ${dia}`,
  };
}

export function padraoNaTela<T extends TipoDePadraoDocumental>(
  tipo: T,
  documento: DocumentoDoPadraoDocumental | null,
): PadraoNaTela<ConteudoDoTipo<T>> {
  const publicado = doTipoOuNulo(tipo, documento === null ? undefined : versaoVigente(documento)?.conteudo);
  const rascunho = doTipoOuNulo(tipo, documento?.rascunho?.conteudo);
  const vazio = doTipoOuNulo(tipo, conteudoVazioDoPadrao(tipo));
  const inicial = rascunho ?? publicado ?? vazio;
  if (inicial === null) throw new ErroInterno(`padrão ${tipo} sem conteúdo inicial`);
  return { documento: documentoDaTela(documento), publicado, inicial };
}

export function chaveDoPadrao(documento: DocumentoDoPadraoDocumental | null): string {
  if (documento === null) return 'vazio';
  return `${String(documento.versoes.length)}-${documento.rascunho === null ? 'publicado' : 'rascunho'}`;
}

function textoDoErro(erro: ErroDoPadraoDocumental): string {
  switch (erro.codigo) {
    case 'padrao_sem_itens':
      return 'o padrão sem nenhum item';
    case 'texto_obrigatorio':
      return `o campo "${erro.campo}" vazio`;
    case 'id_repetido':
      return `o item repetido (${erro.id})`;
    case 'numero_invalido':
      return `o número de ${erro.campo}`;
    case 'tolerancia_com_maximo_menor_que_minimo':
      return '1 tolerância inválida';
    case 'pesos_nao_somam_100':
      return 'a soma dos pesos (precisa fechar 100%)';
    case 'indicador_sem_faixa_na_meta':
      return `o indicador ${erro.id} sem faixa "na meta"`;
  }
}

export function motivoParaNaoPublicar(conteudo: ConteudoDoPadraoDocumental): string | undefined {
  const validado = validarPadraoDocumental(conteudo);
  return validado.ok ? undefined : textoDoErro(validado.erro);
}
