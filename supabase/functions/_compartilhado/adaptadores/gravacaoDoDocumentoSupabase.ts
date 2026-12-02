import type { RepositorioDeDocumentos } from '@central/aplicacao';
import type { Json } from '@central/contratos';
import { ErroInterno, falha, sucesso, versaoVigente, type VersaoPublicada, type VersoesUsadas } from '@central/dominio';
import { ConflitoDeVersaoNoBanco, PublicacaoRecusadaNoBanco, type MotivoDaRecusaNoBanco } from '../errosDaGravacao.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import type { ChaveDoDocumento } from './documentoDoNucleoSupabase.ts';

const CONFLITO_DE_SERIALIZACAO = '40001';

export function padraoVersoesDoBanco(versoesUsadas: VersoesUsadas): Record<string, number> {
  return Object.fromEntries(versoesUsadas.padroes.map(({ tipo, numero }) => [tipo, numero]));
}

type ErroDoBanco = { readonly code: string; readonly message: string } | null;

const RECUSA_PELO_CODIGO: Readonly<Partial<Record<string, MotivoDaRecusaNoBanco>>> = {
  '55P03': 'documento_travado',
  P0002: 'documento_nao_encontrado',
};

function motivoDaRecusa(erro: NonNullable<ErroDoBanco>): MotivoDaRecusaNoBanco | undefined {
  if (erro.code === 'P0001' && erro.message === 'documento_requer_aprovacao') return 'documento_requer_aprovacao';
  return RECUSA_PELO_CODIGO[erro.code];
}

export function exigirGravacao(erro: ErroDoBanco, acao: string): void {
  if (erro === null) return;
  if (erro.code === CONFLITO_DE_SERIALIZACAO) throw new ConflitoDeVersaoNoBanco();
  const recusa = motivoDaRecusa(erro);
  if (recusa !== undefined) throw new PublicacaoRecusadaNoBanco(recusa);
  throw new ErroInterno(`falha ao ${acao}: ${erro.code}`);
}

export type ConversaoParaOBanco<C> = {
  readonly entrada: (conteudo: C) => Json;
  readonly conteudo: (conteudo: C) => Json;
};

export type GravadorDoDocumento = {
  readonly salvarRascunho: (chave: ChaveDoDocumento, entrada: Json, revisaoEsperada: number) => Promise<number>;
  readonly publicar: (
    chave: ChaveDoDocumento,
    versao: Omit<VersaoPublicada<unknown>, 'conteudo'>,
    gravado: { readonly entrada: Json; readonly conteudo: Json; readonly revisaoEsperada: number },
  ) => Promise<void>;
};

function argumentosDaVersao(versao: Omit<VersaoPublicada<unknown>, 'conteudo'>) {
  return {
    p_numero: versao.numero,
    p_vigente_desde: versao.vigenteDesde,
    p_padrao_versoes: padraoVersoesDoBanco(versao.versoesUsadas),
    p_regra_versao: String(versao.versoesUsadas.regra),
  };
}

function argumentosOpcionais(chave: ChaveDoDocumento, revisaoEsperada: number) {
  return {
    ...(chave.ano === null ? {} : { p_ano: chave.ano }),
    p_revisao_esperada: revisaoEsperada,
  };
}

export function criarGravadorDoDocumento(cliente: ClienteDoServidor, autorId: string): GravadorDoDocumento {
  return {
    salvarRascunho: async (chave, entrada, revisaoEsperada) => {
      const gravado = await cliente.rpc('salvar_rascunho_de_documento', {
        p_fazenda_id: chave.fazendaId,
        p_tipo: chave.tipo,
        p_entrada: entrada,
        p_autor_id: autorId,
        ...argumentosOpcionais(chave, revisaoEsperada),
      });
      exigirGravacao(gravado.error, `salvar o rascunho de ${chave.tipo}`);
      if (typeof gravado.data !== 'number') throw new ErroInterno('rascunho salvo sem a revisão do documento');
      return gravado.data;
    },
    publicar: async (chave, versao, { entrada, conteudo, revisaoEsperada }) => {
      const gravado = await cliente.rpc('publicar_documento', {
        p_fazenda_id: chave.fazendaId,
        p_tipo: chave.tipo,
        ...argumentosDaVersao(versao),
        p_entrada: entrada,
        p_conteudo: conteudo,
        p_autor_id: autorId,
        ...argumentosOpcionais(chave, revisaoEsperada),
      });
      exigirGravacao(gravado.error, `publicar ${chave.tipo}`);
    },
  };
}

type GravacaoDoDocumento<C> = Parameters<RepositorioDeDocumentos<C>['guardar']>[1];

type DocumentoGravado<C> = ReturnType<RepositorioDeDocumentos<C>['guardar']>;

export function criarGravacaoDoDocumento<C>(
  cliente: ClienteDoServidor,
  autorId: string,
  paraOBanco: ConversaoParaOBanco<C>,
) {
  const gravador = criarGravadorDoDocumento(cliente, autorId);
  const gravar = async (chave: ChaveDoDocumento, { documento, revisaoEsperada }: GravacaoDoDocumento<C>) => {
    if (documento.rascunho !== null) {
      return gravador.salvarRascunho(chave, paraOBanco.entrada(documento.rascunho.conteudo), revisaoEsperada);
    }
    const vigente = versaoVigente(documento);
    if (vigente === undefined) throw new ErroInterno(`${chave.tipo} sem rascunho nem versão para gravar`);
    await gravador.publicar(chave, vigente, {
      entrada: paraOBanco.entrada(vigente.conteudo),
      conteudo: paraOBanco.conteudo(vigente.conteudo),
      revisaoEsperada,
    });
    return revisaoEsperada + 1;
  };
  return async (chave: ChaveDoDocumento, gravacao: GravacaoDoDocumento<C>): DocumentoGravado<C> => {
    try {
      return sucesso({ ...gravacao.documento, revisao: await gravar(chave, gravacao) });
    } catch (erro) {
      if (!(erro instanceof ConflitoDeVersaoNoBanco)) throw erro;
      return falha({ codigo: 'rascunho_desatualizado', revisaoEsperada: gravacao.revisaoEsperada });
    }
  };
}
