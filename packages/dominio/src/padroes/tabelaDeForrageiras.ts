import type { DiaDaFazenda } from '../compartilhado/datas.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  publicarRascunho,
  versaoVigente,
  type DocumentoVersionado,
  type ErroDePublicacao,
  type VersaoDePadraoUsada,
} from '../documento-versionado/documentoVersionado.ts';
import {
  criarParametrosDaForrageira,
  type ErroDeParametrosDaForrageira,
  type ParametrosDaForrageira,
  type ParametrosDaForrageiraInformados,
} from '../pastagem/parametrosDaForrageira.ts';

export const VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS = 1;

export type ForrageiraInformada = {
  readonly codigo: string;
  readonly nome: string;
  readonly sigla: string;
  readonly parametros: ParametrosDaForrageiraInformados;
};

export type TabelaDeForrageirasInformada = { readonly forrageiras: ReadonlyArray<ForrageiraInformada> };

export type ForrageiraDaTabela = {
  readonly codigo: string;
  readonly nome: string;
  readonly sigla: string;
  readonly parametros: ParametrosDaForrageira;
};

export type DocumentoDasForrageiras = DocumentoVersionado<TabelaDeForrageirasInformada>;

export type TabelaDeForrageirasVigente = {
  readonly forrageiras: ReadonlyArray<ForrageiraDaTabela>;
  readonly versao: VersaoDePadraoUsada;
};

export type ErroDaTabelaDeForrageiras =
  | { readonly codigo: 'tabela_de_forrageiras_vazia' }
  | { readonly codigo: 'forrageira_sem_nome'; readonly forrageira: string }
  | { readonly codigo: 'forrageira_sem_sigla'; readonly forrageira: string }
  | { readonly codigo: 'codigo_da_forrageira_invalido'; readonly forrageira: string }
  | { readonly codigo: 'codigo_da_forrageira_repetido'; readonly forrageira: string }
  | { readonly codigo: 'nome_da_forrageira_repetido'; readonly forrageira: string; readonly nome: string }
  | {
      readonly codigo: 'forrageira_invalida';
      readonly forrageira: string;
      readonly motivo: ErroDeParametrosDaForrageira;
    };

const FORMATO_DO_CODIGO = /^[a-z][a-z0-9_]*$/;

function nomeComparavel(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('pt-BR');
}

export function codigoDaForrageira(nome: string): string {
  const palavras = nomeComparavel(nome)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return /^[a-z]/.test(palavras) ? palavras : `forrageira_${palavras}`.replace(/_+$/, '');
}

type IdentificacaoDaForrageira = Pick<ForrageiraInformada, 'codigo' | 'nome'>;

function erroDaIdentificacao(
  forrageira: ForrageiraInformada,
  anteriores: ReadonlyArray<IdentificacaoDaForrageira>,
): ErroDaTabelaDeForrageiras | undefined {
  const { codigo, nome, sigla } = forrageira;
  if (!FORMATO_DO_CODIGO.test(codigo)) return { codigo: 'codigo_da_forrageira_invalido', forrageira: codigo };
  if (nome.trim() === '') return { codigo: 'forrageira_sem_nome', forrageira: codigo };
  if (sigla.trim() === '') return { codigo: 'forrageira_sem_sigla', forrageira: codigo };
  if (anteriores.some((anterior) => anterior.codigo === codigo)) {
    return { codigo: 'codigo_da_forrageira_repetido', forrageira: codigo };
  }
  if (anteriores.some((anterior) => nomeComparavel(anterior.nome) === nomeComparavel(nome))) {
    return { codigo: 'nome_da_forrageira_repetido', forrageira: codigo, nome };
  }
  return undefined;
}

export function validarForrageira(
  forrageira: ForrageiraInformada,
  anteriores: ReadonlyArray<IdentificacaoDaForrageira> = [],
): Resultado<ForrageiraDaTabela, ErroDaTabelaDeForrageiras> {
  const erro = erroDaIdentificacao(forrageira, anteriores);
  if (erro !== undefined) return falha(erro);
  const parametros = criarParametrosDaForrageira(forrageira.parametros);
  if (!parametros.ok) {
    return falha({ codigo: 'forrageira_invalida', forrageira: forrageira.codigo, motivo: parametros.erro });
  }
  return sucesso({
    codigo: forrageira.codigo,
    nome: forrageira.nome.trim(),
    sigla: forrageira.sigla.trim(),
    parametros: parametros.valor,
  });
}

export function validarTabelaDeForrageiras(
  informada: TabelaDeForrageirasInformada,
): Resultado<ReadonlyArray<ForrageiraDaTabela>, ErroDaTabelaDeForrageiras> {
  if (informada.forrageiras.length === 0) return falha({ codigo: 'tabela_de_forrageiras_vazia' });
  const validadas: ForrageiraDaTabela[] = [];
  for (const forrageira of informada.forrageiras) {
    const validada = validarForrageira(forrageira, validadas);
    if (!validada.ok) return validada;
    validadas.push(validada.valor);
  }
  return sucesso(validadas);
}

export type ErroNaLinhaDaTabela = { readonly indice: number; readonly erro: ErroDaTabelaDeForrageiras };

export function errosDaTabelaDeForrageiras(
  informada: TabelaDeForrageirasInformada,
): ReadonlyArray<ErroNaLinhaDaTabela> {
  return informada.forrageiras.flatMap((forrageira, indice) => {
    const validada = validarForrageira(forrageira, informada.forrageiras.slice(0, indice));
    return validada.ok ? [] : [{ indice, erro: validada.erro }];
  });
}

export function publicarTabelaDeForrageiras(
  documento: DocumentoDasForrageiras,
  dia: DiaDaFazenda,
): Resultado<DocumentoDasForrageiras, ErroDePublicacao<ErroDaTabelaDeForrageiras>> {
  return publicarRascunho(documento, {
    dia,
    versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS },
    validar: validarTabelaDeForrageiras,
  });
}

export function tabelaDeForrageirasVigente(documento: DocumentoDasForrageiras): TabelaDeForrageirasVigente | undefined {
  const vigente = versaoVigente(documento);
  if (vigente === undefined) return undefined;
  const forrageiras = validarTabelaDeForrageiras(vigente.conteudo);
  if (!forrageiras.ok) {
    throw new ErroInterno(
      `versão ${String(vigente.numero)} da tabela de forrageiras inválida: ${forrageiras.erro.codigo}`,
    );
  }
  return { forrageiras: forrageiras.valor, versao: { tipo: 'forrageiras', numero: vigente.numero } };
}

export function parametrosPorForrageira(
  vigente: TabelaDeForrageirasVigente,
): ReadonlyMap<string, ParametrosDaForrageira> {
  return new Map(vigente.forrageiras.map((forrageira) => [forrageira.codigo, forrageira.parametros]));
}
