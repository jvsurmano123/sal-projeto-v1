import { ehDepoisDe, type DiaDaFazenda } from '../compartilhado/datas.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type TipoDePadrao = 'categorias' | 'forrageiras' | 'parametros_manejo';

export type VersaoDePadraoUsada = { readonly tipo: TipoDePadrao; readonly numero: number };

export type VersoesUsadas = {
  readonly padroes: ReadonlyArray<VersaoDePadraoUsada>;
  readonly regra: number;
};

export type VersaoPublicada<C> = {
  readonly numero: number;
  readonly conteudo: C;
  readonly vigenteDesde: DiaDaFazenda;
  readonly versoesUsadas: VersoesUsadas;
};

export type Rascunho<C> = { readonly conteudo: C; readonly baseadoNa: number | null };

export type DocumentoVersionado<C> = {
  readonly versoes: ReadonlyArray<VersaoPublicada<C>>;
  readonly rascunho: Rascunho<C> | null;
};

export type PublicacaoDoDocumento<C, E> = {
  readonly dia: DiaDaFazenda;
  readonly versoesUsadas: VersoesUsadas;
  readonly validar: (conteudo: C) => Resultado<unknown, E>;
};

export type ErroDasVersoesUsadas =
  | { readonly codigo: 'versao_de_padrao_invalida'; readonly tipo: TipoDePadrao; readonly informado: number }
  | { readonly codigo: 'padrao_repetido'; readonly tipo: TipoDePadrao }
  | { readonly codigo: 'versao_da_regra_invalida'; readonly informado: number };

export type ErroDePublicacao<E> =
  | { readonly codigo: 'sem_rascunho' }
  | { readonly codigo: 'conteudo_invalido'; readonly motivo: E }
  | {
      readonly codigo: 'vigencia_antes_da_versao_vigente';
      readonly vigenteDesde: DiaDaFazenda;
      readonly informado: DiaDaFazenda;
    }
  | ErroDasVersoesUsadas;

const PRIMEIRA_VERSAO = 1;

export function criarDocumentoVersionado<C>(conteudo: C): DocumentoVersionado<C> {
  return { versoes: [], rascunho: { conteudo, baseadoNa: null } };
}

export function versaoVigente<C>(documento: DocumentoVersionado<C>): VersaoPublicada<C> | undefined {
  return documento.versoes.at(-1);
}

export function versaoVigenteNoDia<C>(
  documento: DocumentoVersionado<C>,
  dia: DiaDaFazenda,
): VersaoPublicada<C> | undefined {
  return documento.versoes.findLast((versao) => !ehDepoisDe(versao.vigenteDesde, dia));
}

export function editarRascunho<C>(documento: DocumentoVersionado<C>, conteudo: C): DocumentoVersionado<C> {
  const baseadoNa = documento.rascunho?.baseadoNa ?? versaoVigente(documento)?.numero ?? null;
  return { versoes: documento.versoes, rascunho: { conteudo, baseadoNa } };
}

function ehNumeroDeVersao(numero: number): boolean {
  return Number.isSafeInteger(numero) && numero >= PRIMEIRA_VERSAO;
}

function validarVersoesUsadas({ padroes, regra }: VersoesUsadas): ErroDasVersoesUsadas | undefined {
  const invalida = padroes.find(({ numero }) => !ehNumeroDeVersao(numero));
  if (invalida !== undefined) {
    return { codigo: 'versao_de_padrao_invalida', tipo: invalida.tipo, informado: invalida.numero };
  }
  const repetido = padroes.find(({ tipo }, indice) => padroes.findIndex((padrao) => padrao.tipo === tipo) !== indice);
  if (repetido !== undefined) {
    return { codigo: 'padrao_repetido', tipo: repetido.tipo };
  }
  if (!ehNumeroDeVersao(regra)) {
    return { codigo: 'versao_da_regra_invalida', informado: regra };
  }
  return undefined;
}

function validarVigencia<C, E>(
  vigente: VersaoPublicada<C> | undefined,
  dia: DiaDaFazenda,
): ErroDePublicacao<E> | undefined {
  if (vigente === undefined || !ehDepoisDe(vigente.vigenteDesde, dia)) {
    return undefined;
  }
  return { codigo: 'vigencia_antes_da_versao_vigente', vigenteDesde: vigente.vigenteDesde, informado: dia };
}

export function publicarRascunho<C, E>(
  documento: DocumentoVersionado<C>,
  publicacao: PublicacaoDoDocumento<C, E>,
): Resultado<DocumentoVersionado<C>, ErroDePublicacao<E>> {
  const { rascunho } = documento;
  if (rascunho === null) {
    return falha({ codigo: 'sem_rascunho' });
  }
  const vigente = versaoVigente(documento);
  const erro = validarVersoesUsadas(publicacao.versoesUsadas) ?? validarVigencia<C, E>(vigente, publicacao.dia);
  if (erro !== undefined) {
    return falha(erro);
  }
  const validado = publicacao.validar(rascunho.conteudo);
  if (!validado.ok) {
    return falha({ codigo: 'conteudo_invalido', motivo: validado.erro });
  }
  const versao: VersaoPublicada<C> = {
    numero: (vigente?.numero ?? 0) + 1,
    conteudo: rascunho.conteudo,
    vigenteDesde: publicacao.dia,
    versoesUsadas: publicacao.versoesUsadas,
  };
  return sucesso({ versoes: [...documento.versoes, versao], rascunho: null });
}
