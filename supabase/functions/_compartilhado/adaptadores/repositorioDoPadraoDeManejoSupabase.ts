import type { Leitura, RepositorioDoPadraoDeManejo } from '@central/aplicacao';
import { esquemaDoPadraoDeManejoInformado } from '@central/contratos';
import {
  ErroInterno,
  falha,
  sucesso,
  versaoVigente,
  type DocumentoDoPadraoDeManejo,
  type PadraoDeManejoInformado,
  type Rascunho,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { COLUNAS_DA_VERSAO, versaoDaLinha } from './versaoDoPadraoDeManejo.ts';

const TIPO_DO_PADRAO = 'parametros_manejo';

type LinhaDoRascunho = { readonly conteudo: unknown; readonly baseado_na: number | null };

function rascunhoDaLinha(linha: LinhaDoRascunho | null): Rascunho<PadraoDeManejoInformado> | null {
  if (linha === null || linha.conteudo === null) return null;
  const conteudo = esquemaDoPadraoDeManejoInformado.safeParse(linha.conteudo);
  if (!conteudo.success) throw new ErroInterno('rascunho do padrão de manejo fora do formato');
  return { conteudo: conteudo.data, baseadoNa: linha.baseado_na };
}

function conteudoParaOBanco(conteudo: PadraoDeManejoInformado) {
  return esquemaDoPadraoDeManejoInformado.parse(conteudo);
}

export async function lerDocumentoDoPadraoDeManejo(
  cliente: ClienteDoServidor,
): Leitura<DocumentoDoPadraoDeManejo | null> {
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
  const documento: DocumentoDoPadraoDeManejo = {
    versoes: versoes.data.map(versaoDaLinha),
    rascunho: rascunhoDaLinha(rascunho.data),
  };
  return sucesso(documento.versoes.length === 0 && documento.rascunho === null ? null : documento);
}

function salvarRascunho(cliente: ClienteDoServidor, autorId: string, rascunho: Rascunho<PadraoDeManejoInformado>) {
  return cliente.rpc('salvar_rascunho_do_padrao', {
    p_tipo: TIPO_DO_PADRAO,
    p_conteudo: conteudoParaOBanco(rascunho.conteudo),
    p_autor_id: autorId,
    ...(rascunho.baseadoNa === null ? {} : { p_baseado_na: rascunho.baseadoNa }),
  });
}

function publicarVigente(cliente: ClienteDoServidor, autorId: string, documento: DocumentoDoPadraoDeManejo) {
  const vigente = versaoVigente(documento);
  if (vigente === undefined) throw new ErroInterno('padrão de manejo sem rascunho nem versão para gravar');
  return cliente.rpc('publicar_padrao_de_manejo', {
    p_numero: vigente.numero,
    p_conteudo: conteudoParaOBanco(vigente.conteudo),
    p_vigente_desde: vigente.vigenteDesde,
    p_autor_id: autorId,
  });
}

export function criarRepositorioDoPadraoDeManejoSupabase(
  cliente: ClienteDoServidor,
  autorId: string,
): RepositorioDoPadraoDeManejo {
  return {
    ler: () => lerDocumentoDoPadraoDeManejo(cliente),
    salvar: async (documento) => {
      const gravado =
        documento.rascunho === null
          ? await publicarVigente(cliente, autorId, documento)
          : await salvarRascunho(cliente, autorId, documento.rascunho);
      return gravado.error === null ? sucesso(documento) : falha(falhaDoSupabase(gravado.status));
    },
  };
}
