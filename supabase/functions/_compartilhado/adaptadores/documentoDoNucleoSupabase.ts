import type { TipoDoDocumentoDoNucleo } from '@central/contratos';
import {
  criarDiaDaFazenda,
  ErroInterno,
  type DocumentoVersionado,
  type DiaDaFazenda,
  type TipoDePadrao,
  type VersaoDePadraoUsada,
  type VersaoPublicada,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

export type ChaveDoDocumento = {
  readonly fazendaId: string;
  readonly tipo: TipoDoDocumentoDoNucleo;
  readonly ano: number | null;
};

export type CabecalhoDaVersao = Omit<VersaoPublicada<unknown>, 'conteudo'> & { readonly id: string };

export type VersaoLida = {
  readonly cabecalho: CabecalhoDaVersao;
  readonly entrada: unknown;
  readonly publicadoPor: string | null;
};

export type VersoesLidas = {
  readonly vigente: VersaoLida | undefined;
  readonly rascunho: { readonly numero: number; readonly entrada: unknown } | undefined;
};

export type DocumentoLido = VersoesLidas & { readonly revisao: number };

export type VersaoVigenteNoBanco = {
  readonly numero: number;
  readonly vigenteDesde: string;
  readonly publicadoPor: string | null;
  readonly temRascunho: boolean;
};

export type LinhaDaVersao = {
  readonly id: string;
  readonly numero: number;
  readonly estado: string;
  readonly vigente_desde: string | null;
  readonly padrao_versoes: unknown;
  readonly regra_versao: string | null;
  readonly publicado_por: string | null;
  readonly entrada: unknown;
};

const COLUNAS_DO_DOCUMENTO = `id, criado_em, revisao,
  documento_versao!documento_versao_documento_id_fk (id, numero, estado, vigente_desde, padrao_versoes, regra_versao,
    publicado_por, entrada)`;

const TIPOS_DE_PADRAO: ReadonlyArray<TipoDePadrao> = ['categorias', 'forrageiras', 'parametros_manejo'];

const REGRA_DA_VERSAO = /^(\d+)(?:\.\d+){0,2}$/;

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

export function documentoDasLinhas(linhas: ReadonlyArray<LinhaDaVersao>): VersoesLidas {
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
            publicadoPor: publicada.publicado_por,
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
  return lido.data === null
    ? undefined
    : { ...documentoDasLinhas(lido.data.documento_versao), revisao: lido.data.revisao };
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
  return async (chave: ChaveDoDocumento): Promise<VersaoVigenteNoBanco | null> => {
    const lido = await lerDocumentoDoNucleo(cliente, chave);
    if (lido?.vigente === undefined) return null;
    const { numero, vigenteDesde } = lido.vigente.cabecalho;
    return { numero, vigenteDesde, publicadoPor: lido.vigente.publicadoPor, temRascunho: lido.rascunho !== undefined };
  };
}
