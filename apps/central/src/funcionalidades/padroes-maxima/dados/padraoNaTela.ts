import { conferirAntesDePublicar } from '@central/aplicacao/conferencia';
import {
  conteudoVazioDoPadrao,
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
  const inicial = rascunho ?? publicado ?? conteudoVazioDoPadrao(tipo);
  return { documento: documentoDaTela(documento), publicado, inicial };
}

export function chaveDoPadrao(documento: DocumentoDoPadraoDocumental | null): string {
  if (documento === null) return 'vazio';
  return `${String(documento.versoes.length)}-${documento.rascunho === null ? 'publicado' : 'rascunho'}`;
}

type ErroDaSaudeDoPadrao = Extract<
  ErroDoPadraoDocumental,
  {
    codigo:
      | 'componente_da_saude_desconhecido'
      | 'componente_da_saude_faltando'
      | 'faixas_da_saude_invertidas'
      | 'parametros_da_saude_invalidos';
  }
>;

function ehErroDaSaude(erro: ErroDoPadraoDocumental): erro is ErroDaSaudeDoPadrao {
  return (
    erro.codigo === 'componente_da_saude_desconhecido' ||
    erro.codigo === 'componente_da_saude_faltando' ||
    erro.codigo === 'faixas_da_saude_invertidas' ||
    erro.codigo === 'parametros_da_saude_invalidos'
  );
}

function textoDoErroDaSaude(erro: ErroDaSaudeDoPadrao): string {
  switch (erro.codigo) {
    case 'componente_da_saude_desconhecido':
      return `o componente desconhecido (${erro.id})`;
    case 'componente_da_saude_faltando':
      return `o componente que falta (${erro.id})`;
    case 'faixas_da_saude_invertidas':
      return 'as faixas da saúde fora de ordem';
    case 'parametros_da_saude_invalidos':
      return 'os parâmetros da saúde fora de ordem';
  }
}

const CODIGOS_DE_CONFERENCIA = [
  'tolerancia_com_maximo_menor_que_minimo',
  'pesos_nao_somam_100',
  'limite_ilegivel_pelo_motor',
  'alerta_do_motor_faltando',
  'secao_do_roteiro_vazia',
] as const;

type ErroDeConferencia = Extract<ErroDoPadraoDocumental, { codigo: (typeof CODIGOS_DE_CONFERENCIA)[number] }>;

function ehErroDeConferencia(erro: ErroDoPadraoDocumental): erro is ErroDeConferencia {
  return CODIGOS_DE_CONFERENCIA.some((codigo) => codigo === erro.codigo);
}

function textoDoErroDeConferencia(erro: ErroDeConferencia): string {
  switch (erro.codigo) {
    case 'tolerancia_com_maximo_menor_que_minimo':
      return '1 tolerância inválida';
    case 'pesos_nao_somam_100':
      return 'a soma dos pesos (precisa fechar 100%)';
    case 'alerta_do_motor_faltando':
      return `o alerta ${erro.id}, que o motor de alertas lê`;
    case 'secao_do_roteiro_vazia':
      return `a seção ${erro.id} do roteiro sem nenhum item`;
    case 'limite_ilegivel_pelo_motor':
      return `o limite de ${erro.id} (o motor de alertas precisa ler o número: "N dias", "N %" ou "dia N")`;
  }
}

function textoDoErro(erro: ErroDoPadraoDocumental): string {
  if (ehErroDaSaude(erro)) return textoDoErroDaSaude(erro);
  if (ehErroDeConferencia(erro)) return textoDoErroDeConferencia(erro);
  switch (erro.codigo) {
    case 'padrao_sem_itens':
      return 'o padrão sem nenhum item';
    case 'texto_obrigatorio':
      return `o campo "${erro.campo}" vazio`;
    case 'id_repetido':
      return `o item repetido (${erro.id})`;
    case 'numero_invalido':
      return `o número de ${erro.campo}`;
    case 'indicador_sem_faixa_na_meta':
      return `o indicador ${erro.id} sem faixa "na meta"`;
    case 'tela_invalida':
      return `a tela "${erro.tela}" (o caminho começa com "/")`;
    case 'medida_incompleta':
      return `a unidade ou o alvo da pergunta ${erro.id}`;
  }
}

export function motivoParaNaoPublicar(conteudo: ConteudoDoPadraoDocumental): string | undefined {
  const validado = validarPadraoDocumental(conteudo);
  if (!validado.ok) return textoDoErro(validado.erro);
  const conferido = conferirAntesDePublicar(conteudo);
  return conferido === null ? undefined : textoDoErro(conferido);
}
