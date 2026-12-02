import type { Leitura, RepositorioDasForrageiras } from '@central/aplicacao';
import { esquemaDaTabelaDeForrageirasInformada } from '@central/contratos';
import {
  criarDiaDaFazenda,
  ErroInterno,
  falha,
  sucesso,
  VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS,
  versaoVigente,
  type DocumentoDasForrageiras,
  type ForrageiraInformada,
  type Rascunho,
  type TabelaDeForrageirasInformada,
  type VersaoPublicada,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const TIPO_DO_PADRAO = 'forrageiras';

export type LinhaDaForrageira = {
  readonly codigo: string;
  readonly sigla: string;
  readonly nome: string;
  readonly producao_potencial_kg_ms_ha: number;
  readonly diferimento_kg_ms_ha: number;
  readonly densidade_kg_ms_cm: number;
  readonly dias_safra: number;
  readonly altura_entrada_cm: number | null;
  readonly altura_saida_cm: number | null;
  readonly ordem: number;
};

export type LinhaDaVersaoDasForrageiras = {
  readonly numero: number;
  readonly vigente_desde: string | null;
  readonly forrageira: ReadonlyArray<LinhaDaForrageira>;
};

const COLUNAS_DA_VERSAO = `numero, vigente_desde,
  forrageira (codigo, sigla, nome, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha, densidade_kg_ms_cm, dias_safra,
    altura_entrada_cm, altura_saida_cm, ordem)`;

type LinhaDoRascunho = { readonly conteudo: unknown; readonly baseado_na: number | null };

function alturasDaLinha(linha: LinhaDaForrageira): ForrageiraInformada['parametros']['alturas'] {
  if (linha.altura_entrada_cm === null || linha.altura_saida_cm === null) return 'sem_altura';
  return { entradaEmCm: linha.altura_entrada_cm, saidaEmCm: linha.altura_saida_cm };
}

function forrageiraDaLinha(linha: LinhaDaForrageira): ForrageiraInformada {
  return {
    codigo: linha.codigo,
    nome: linha.nome,
    sigla: linha.sigla,
    parametros: {
      producaoPotencial: linha.producao_potencial_kg_ms_ha,
      diferimento: linha.diferimento_kg_ms_ha,
      densidadeEmKgMsPorCm: linha.densidade_kg_ms_cm,
      diasDeSafra: linha.dias_safra,
      alturas: alturasDaLinha(linha),
    },
  };
}

export function versaoDasForrageirasDaLinha(
  linha: LinhaDaVersaoDasForrageiras,
): VersaoPublicada<TabelaDeForrageirasInformada> {
  const vigenteDesde = criarDiaDaFazenda(linha.vigente_desde ?? '');
  if (!vigenteDesde.ok) {
    throw new ErroInterno(`versão ${String(linha.numero)} das forrageiras publicada sem vigência`);
  }
  return {
    numero: linha.numero,
    vigenteDesde: vigenteDesde.valor,
    versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS },
    conteudo: { forrageiras: [...linha.forrageira].sort((a, b) => a.ordem - b.ordem).map(forrageiraDaLinha) },
  };
}

function rascunhoDaLinha(linha: LinhaDoRascunho | null): Rascunho<TabelaDeForrageirasInformada> | null {
  if (linha === null || linha.conteudo === null) return null;
  const conteudo = esquemaDaTabelaDeForrageirasInformada.safeParse(linha.conteudo);
  if (!conteudo.success) throw new ErroInterno('rascunho das forrageiras fora do formato');
  return { conteudo: conteudo.data, baseadoNa: linha.baseado_na };
}

function conteudoParaOBanco(conteudo: TabelaDeForrageirasInformada) {
  return esquemaDaTabelaDeForrageirasInformada.parse(conteudo);
}

async function lerDocumento(cliente: ClienteDoServidor): Leitura<DocumentoDasForrageiras | null> {
  const [versoes, rascunho] = await Promise.all([
    cliente
      .from('padrao_versao')
      .select(COLUNAS_DA_VERSAO)
      .eq('tipo', TIPO_DO_PADRAO)
      .eq('estado', 'publicada')
      .order('numero'),
    cliente.from('padrao_rascunho').select('conteudo, baseado_na').eq('tipo', TIPO_DO_PADRAO).maybeSingle(),
  ]);
  if (versoes.error !== null) return falha(falhaDoSupabase(versoes.status));
  if (rascunho.error !== null) return falha(falhaDoSupabase(rascunho.status));
  const documento: DocumentoDasForrageiras = {
    versoes: versoes.data.map(versaoDasForrageirasDaLinha),
    rascunho: rascunhoDaLinha(rascunho.data),
  };
  return sucesso(documento.versoes.length === 0 && documento.rascunho === null ? null : documento);
}

function salvarRascunho(cliente: ClienteDoServidor, autorId: string, rascunho: Rascunho<TabelaDeForrageirasInformada>) {
  return cliente.rpc('salvar_rascunho_do_padrao', {
    p_tipo: TIPO_DO_PADRAO,
    p_conteudo: conteudoParaOBanco(rascunho.conteudo),
    p_autor_id: autorId,
    ...(rascunho.baseadoNa === null ? {} : { p_baseado_na: rascunho.baseadoNa }),
  });
}

function publicarVigente(cliente: ClienteDoServidor, autorId: string, documento: DocumentoDasForrageiras) {
  const vigente = versaoVigente(documento);
  if (vigente === undefined) throw new ErroInterno('forrageiras sem rascunho nem versão para gravar');
  return cliente.rpc('publicar_tabela_de_forrageiras', {
    p_numero: vigente.numero,
    p_conteudo: conteudoParaOBanco(vigente.conteudo),
    p_vigente_desde: vigente.vigenteDesde,
    p_autor_id: autorId,
  });
}

export function criarRepositorioDasForrageirasSupabase(
  cliente: ClienteDoServidor,
  autorId: string,
): RepositorioDasForrageiras {
  return {
    ler: () => lerDocumento(cliente),
    salvar: async (documento) => {
      const gravado =
        documento.rascunho === null
          ? await publicarVigente(cliente, autorId, documento)
          : await salvarRascunho(cliente, autorId, documento.rascunho);
      return gravado.error === null ? sucesso(documento) : falha(falhaDoSupabase(gravado.status));
    },
  };
}
