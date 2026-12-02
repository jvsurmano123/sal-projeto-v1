import type { Json, TipoDoDocumentoDoNucleo } from '@central/contratos';
import {
  criarDiaDaFazenda,
  ErroInterno,
  versaoVigente,
  type DocumentoVersionado,
  type DiaDaFazenda,
  type TipoDePadrao,
  type VersaoDePadraoUsada,
  type VersaoPublicada,
  type VersoesUsadas,
} from '@central/dominio';
import { ConflitoDeVersaoNoBanco } from '../errosDaGravacao.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

export type ChaveDoDocumento = {
  readonly fazendaId: string;
  readonly tipo: TipoDoDocumentoDoNucleo;
  readonly ano: number | null;
};

export type CabecalhoDaVersao = Omit<VersaoPublicada<unknown>, 'conteudo'> & { readonly id: string };

export type VersaoLida = { readonly cabecalho: CabecalhoDaVersao; readonly entrada: unknown };

export type DocumentoLido = {
  readonly vigente: VersaoLida | undefined;
  readonly rascunho: { readonly numero: number; readonly entrada: unknown } | undefined;
};

export type LinhaDaVersao = {
  readonly id: string;
  readonly numero: number;
  readonly estado: string;
  readonly vigente_desde: string | null;
  readonly padrao_versoes: unknown;
  readonly regra_versao: string | null;
  readonly entrada: unknown;
};

const COLUNAS_DO_DOCUMENTO = `id, criado_em,
  documento_versao!documento_versao_documento_id_fk (id, numero, estado, vigente_desde, padrao_versoes, regra_versao,
    entrada)`;

const TIPOS_DE_PADRAO: ReadonlyArray<TipoDePadrao> = ['categorias', 'forrageiras', 'parametros_manejo'];

const REGRA_DA_VERSAO = /^(\d+)(?:\.\d+){0,2}$/;

const CONFLITO_DE_SERIALIZACAO = '40001';

function regraDaLinha(regraVersao: string | null): number {
  const regra = REGRA_DA_VERSAO.exec(regraVersao ?? '')?.[1];
  if (regra === undefined) throw new ErroInterno('versão publicada sem a versão da regra');
  return Number(regra);
}

function padroesDaLinha(padraoVersoes: unknown): ReadonlyArray<VersaoDePadraoUsada> {
  if (typeof padraoVersoes !== 'object' || padraoVersoes === null || Array.isArray(padraoVersoes)) {
    throw new ErroInterno('versão publicada com as versões de padrão fora do formato');
  }
  return Object.entries(padraoVersoes).map(([chave, numero]) => {
    const tipo = TIPOS_DE_PADRAO.find((conhecido) => conhecido === chave);
    if (tipo === undefined || typeof numero !== 'number') {
      throw new ErroInterno(`versão publicada com padrão desconhecido: ${chave}`);
    }
    return { tipo, numero };
  });
}

function vigenciaDaLinha(linha: LinhaDaVersao): DiaDaFazenda {
  const dia = criarDiaDaFazenda(linha.vigente_desde ?? '');
  if (!dia.ok) throw new ErroInterno(`versão ${String(linha.numero)} publicada sem vigência`);
  return dia.valor;
}

export function documentoDasLinhas(linhas: ReadonlyArray<LinhaDaVersao>): DocumentoLido {
  const ordenadas = [...linhas].sort((a, b) => a.numero - b.numero);
  const publicada = ordenadas.findLast((linha) => linha.estado === 'publicada');
  const emEdicao = ordenadas.findLast(
    (linha) => linha.estado !== 'publicada' && linha.numero > (publicada?.numero ?? 0) && linha.entrada !== null,
  );
  return {
    vigente:
      publicada === undefined
        ? undefined
        : {
            cabecalho: {
              id: publicada.id,
              numero: publicada.numero,
              vigenteDesde: vigenciaDaLinha(publicada),
              versoesUsadas: {
                padroes: padroesDaLinha(publicada.padrao_versoes),
                regra: regraDaLinha(publicada.regra_versao),
              },
            },
            entrada: publicada.entrada,
          },
    rascunho: emEdicao === undefined ? undefined : { numero: emEdicao.numero, entrada: emEdicao.entrada },
  };
}

export async function lerDocumentoDoNucleo(cliente: ClienteDoServidor, chave: ChaveDoDocumento) {
  const consulta = cliente
    .from('documento')
    .select(COLUNAS_DO_DOCUMENTO)
    .eq('fazenda_id', chave.fazendaId)
    .eq('tipo', chave.tipo);
  const doAno = chave.tipo === 'carga_suporte' || chave.ano === null ? consulta : consulta.eq('ano', chave.ano);
  const lido = await doAno.order('criado_em', { ascending: false }).order('id').limit(1).maybeSingle();
  if (lido.error !== null) throw new ErroInterno(`falha ao ler o documento ${chave.tipo}: ${lido.error.code}`);
  return lido.data === null ? undefined : documentoDasLinhas(lido.data.documento_versao);
}

export function padraoVersoesDoBanco(versoesUsadas: VersoesUsadas): Record<string, number> {
  return Object.fromEntries(versoesUsadas.padroes.map(({ tipo, numero }) => [tipo, numero]));
}

type ErroDoBanco = { readonly code: string } | null;

export function exigirGravacao(erro: ErroDoBanco, acao: string): void {
  if (erro === null) return;
  if (erro.code === CONFLITO_DE_SERIALIZACAO) throw new ConflitoDeVersaoNoBanco();
  throw new ErroInterno(`falha ao ${acao}: ${erro.code}`);
}

export type ConversaoParaOBanco<C> = {
  readonly entrada: (conteudo: C) => Json;
  readonly conteudo: (conteudo: C) => Json;
};

export type GravadorDoDocumento = {
  readonly salvarRascunho: (chave: ChaveDoDocumento, entrada: Json) => Promise<void>;
  readonly publicar: (
    chave: ChaveDoDocumento,
    versao: Omit<VersaoPublicada<unknown>, 'conteudo'>,
    gravado: { readonly entrada: Json; readonly conteudo: Json },
  ) => Promise<void>;
};

export function criarGravadorDoDocumento(cliente: ClienteDoServidor, autorId: string): GravadorDoDocumento {
  return {
    salvarRascunho: async (chave, entrada) => {
      const gravado = await cliente.rpc('salvar_rascunho_de_documento', {
        p_fazenda_id: chave.fazendaId,
        p_tipo: chave.tipo,
        p_entrada: entrada,
        p_autor_id: autorId,
        ...(chave.ano === null ? {} : { p_ano: chave.ano }),
      });
      exigirGravacao(gravado.error, `salvar o rascunho de ${chave.tipo}`);
    },
    publicar: async (chave, versao, { entrada, conteudo }) => {
      const gravado = await cliente.rpc('publicar_documento', {
        p_fazenda_id: chave.fazendaId,
        p_tipo: chave.tipo,
        p_numero: versao.numero,
        p_vigente_desde: versao.vigenteDesde,
        p_padrao_versoes: padraoVersoesDoBanco(versao.versoesUsadas),
        p_regra_versao: String(versao.versoesUsadas.regra),
        p_entrada: entrada,
        p_conteudo: conteudo,
        p_autor_id: autorId,
        ...(chave.ano === null ? {} : { p_ano: chave.ano }),
      });
      exigirGravacao(gravado.error, `publicar ${chave.tipo}`);
    },
  };
}

export function criarGravacaoDoDocumento<C>(
  cliente: ClienteDoServidor,
  autorId: string,
  paraOBanco: ConversaoParaOBanco<C>,
) {
  const gravador = criarGravadorDoDocumento(cliente, autorId);
  return async (chave: ChaveDoDocumento, documento: DocumentoVersionado<C>): Promise<void> => {
    if (documento.rascunho !== null) {
      await gravador.salvarRascunho(chave, paraOBanco.entrada(documento.rascunho.conteudo));
      return;
    }
    const vigente = versaoVigente(documento);
    if (vigente === undefined) throw new ErroInterno(`${chave.tipo} sem rascunho nem versão para gravar`);
    await gravador.publicar(chave, vigente, {
      entrada: paraOBanco.entrada(vigente.conteudo),
      conteudo: paraOBanco.conteudo(vigente.conteudo),
    });
  };
}

export type LeitoresDoConteudo<C> = {
  readonly daVigente: (versao: VersaoLida) => Promise<C>;
  readonly doRascunho: (entrada: unknown) => Promise<C>;
};

export function temVersao(lido: DocumentoLido | undefined): lido is DocumentoLido {
  return lido !== undefined && (lido.vigente !== undefined || lido.rascunho !== undefined);
}

export async function montarDocumento<C>(
  lido: DocumentoLido,
  leitores: LeitoresDoConteudo<C>,
): Promise<DocumentoVersionado<C>> {
  const { vigente, rascunho } = lido;
  const [daVigente, doRascunho] = await Promise.all([
    vigente === undefined ? undefined : leitores.daVigente(vigente),
    rascunho === undefined ? undefined : leitores.doRascunho(rascunho.entrada),
  ]);
  const versoes =
    vigente === undefined || daVigente === undefined
      ? []
      : [
          {
            numero: vigente.cabecalho.numero,
            vigenteDesde: vigente.cabecalho.vigenteDesde,
            versoesUsadas: vigente.cabecalho.versoesUsadas,
            conteudo: daVigente,
          },
        ];
  return {
    versoes,
    rascunho: doRascunho === undefined ? null : { conteudo: doRascunho, baseadoNa: versoes.at(-1)?.numero ?? null },
  };
}

export function criarLeitorDaVersaoVigenteSupabase(cliente: ClienteDoServidor) {
  return async (chave: ChaveDoDocumento): Promise<number | null> =>
    (await lerDocumentoDoNucleo(cliente, chave))?.vigente?.cabecalho.numero ?? null;
}
