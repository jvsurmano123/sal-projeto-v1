import type { Leitura, RepositorioDosPadroesDocumentais } from '@central/aplicacao';
import { esquemaDoConteudoDoPadraoDocumental } from '@central/contratos';
import {
  criarDiaDaFazenda,
  ErroInterno,
  falha,
  sucesso,
  VERSAO_REGRA_DOS_PADROES_DOCUMENTAIS,
  versaoVigente,
  type ConteudoDoPadraoDocumental,
  type DocumentoDoPadraoDocumental,
  type TipoDePadraoDocumental,
  type VersaoPublicada,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export type LinhaDaVersaoDocumental = {
  readonly numero: number;
  readonly vigente_desde: string | null;
  readonly padrao_documento: ReadonlyArray<{ readonly conteudo: unknown }>;
};

export type LinhaDoRascunhoDocumental = { readonly conteudo: unknown; readonly baseado_na: number | null };

export function conteudoDoTipo(tipo: TipoDePadraoDocumental, bruto: unknown): ConteudoDoPadraoDocumental {
  const lido = esquemaDoConteudoDoPadraoDocumental.safeParse(bruto);
  if (!lido.success || lido.data.tipo !== tipo) throw new ErroInterno(`padrão ${tipo} fora do formato`);
  return lido.data;
}

export function versaoDocumentalDaLinha(
  tipo: TipoDePadraoDocumental,
  linha: LinhaDaVersaoDocumental,
): VersaoPublicada<ConteudoDoPadraoDocumental> {
  const vigenteDesde = criarDiaDaFazenda(linha.vigente_desde ?? '');
  const documento = linha.padrao_documento[0];
  if (!vigenteDesde.ok || documento === undefined) {
    throw new ErroInterno(`versão ${String(linha.numero)} de ${tipo} publicada sem vigência ou sem conteúdo`);
  }
  return {
    numero: linha.numero,
    vigenteDesde: vigenteDesde.valor,
    versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DOS_PADROES_DOCUMENTAIS },
    conteudo: conteudoDoTipo(tipo, documento.conteudo),
  };
}

export function documentoDasLinhas(
  tipo: TipoDePadraoDocumental,
  versoes: ReadonlyArray<LinhaDaVersaoDocumental>,
  rascunho: LinhaDoRascunhoDocumental | null,
): DocumentoDoPadraoDocumental | null {
  const documento: DocumentoDoPadraoDocumental = {
    versoes: versoes.map((linha) => versaoDocumentalDaLinha(tipo, linha)),
    rascunho:
      rascunho === null || rascunho.conteudo === null
        ? null
        : { conteudo: conteudoDoTipo(tipo, rascunho.conteudo), baseadoNa: rascunho.baseado_na },
  };
  return documento.versoes.length === 0 && documento.rascunho === null ? null : documento;
}

async function lerDocumento(
  cliente: ClienteDoServidor,
  tipo: TipoDePadraoDocumental,
): Leitura<DocumentoDoPadraoDocumental | null> {
  const [versoes, rascunho] = await Promise.all([
    cliente
      .from('padrao_versao')
      .select('numero, vigente_desde, padrao_documento (conteudo)')
      .eq('tipo', tipo)
      .eq('estado', 'publicada')
      .order('numero'),
    cliente.from('padrao_rascunho').select('conteudo, baseado_na').eq('tipo', tipo).maybeSingle(),
  ]);
  if (versoes.error !== null) return falha(falhaDoSupabase(versoes.status));
  if (rascunho.error !== null) return falha(falhaDoSupabase(rascunho.status));
  return sucesso(documentoDasLinhas(tipo, versoes.data, rascunho.data));
}

type PedidoDeGravacao = {
  readonly autorId: string;
  readonly tipo: TipoDePadraoDocumental;
  readonly documento: DocumentoDoPadraoDocumental;
};

async function gravar(cliente: ClienteDoServidor, { autorId, tipo, documento }: PedidoDeGravacao) {
  const { rascunho } = documento;
  if (rascunho !== null) {
    return cliente.rpc('salvar_rascunho_do_padrao', {
      p_tipo: tipo,
      p_conteudo: esquemaDoConteudoDoPadraoDocumental.parse(rascunho.conteudo),
      p_autor_id: autorId,
      ...(rascunho.baseadoNa === null ? {} : { p_baseado_na: rascunho.baseadoNa }),
    });
  }
  const vigente = versaoVigente(documento);
  if (vigente === undefined) throw new ErroInterno(`${tipo} sem rascunho nem versão para gravar`);
  return cliente.rpc('publicar_padrao_documental', {
    p_tipo: tipo,
    p_numero: vigente.numero,
    p_conteudo: esquemaDoConteudoDoPadraoDocumental.parse(vigente.conteudo),
    p_vigente_desde: vigente.vigenteDesde,
    p_autor_id: autorId,
  });
}

export function criarRepositorioDosPadroesDocumentaisSupabase(
  cliente: ClienteDoServidor,
  autorId: string,
): RepositorioDosPadroesDocumentais {
  return {
    ler: (tipo) => lerDocumento(cliente, tipo),
    salvar: async (tipo, documento) => {
      const gravado = await gravar(cliente, { autorId, tipo, documento });
      return gravado.error === null ? sucesso(documento) : falha(falhaDoSupabase(gravado.status));
    },
  };
}
