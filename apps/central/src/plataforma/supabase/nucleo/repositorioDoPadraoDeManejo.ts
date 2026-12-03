import type { Leitura, RepositorioDoPadraoDeManejo } from '@central/aplicacao';
import { esquemaDoPadraoDeManejoInformado } from '@central/contratos';
import {
  ErroInterno,
  falha,
  sucesso,
  type DocumentoDoPadraoDeManejo,
  type PadraoDeManejoInformado,
  type Rascunho,
} from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { recusarEscrita } from './recusarEscrita.ts';
import { COLUNAS_DA_VERSAO, versaoDaLinha } from './versaoDoPadraoDeManejo.ts';

const TIPO_DO_PADRAO = 'parametros_manejo';

type LinhaDoRascunho = { readonly conteudo: unknown; readonly baseado_na: number | null };

function rascunhoDaLinha(linha: LinhaDoRascunho | null): Rascunho<PadraoDeManejoInformado> | null {
  if (linha === null || linha.conteudo === null) return null;
  const conteudo = esquemaDoPadraoDeManejoInformado.safeParse(linha.conteudo);
  if (!conteudo.success) throw new ErroInterno('rascunho do padrão de manejo fora do formato');
  return { conteudo: conteudo.data, baseadoNa: linha.baseado_na };
}

async function lerDocumentoDoPadraoDeManejo(cliente: ClienteSupabase): Leitura<DocumentoDoPadraoDeManejo | null> {
  const [versoes, rascunho] = await Promise.all([
    cliente
      .from('padrao_versao')
      .select(COLUNAS_DA_VERSAO)
      .eq('tipo', TIPO_DO_PADRAO)
      .eq('estado', 'publicada')
      .order('numero'),
    cliente.from('padrao_rascunho').select('conteudo, baseado_na').eq('tipo', TIPO_DO_PADRAO).maybeSingle(),
  ]);
  if (versoes.error !== null) return falha(falhaDaConsulta(versoes.status));
  if (rascunho.error !== null) return falha(falhaDaConsulta(rascunho.status));
  const documento: DocumentoDoPadraoDeManejo = {
    versoes: versoes.data.map(versaoDaLinha),
    rascunho: rascunhoDaLinha(rascunho.data),
  };
  return sucesso(documento.versoes.length === 0 && documento.rascunho === null ? null : documento);
}

export function criarRepositorioDoPadraoDeManejoSupabase(cliente: ClienteSupabase): RepositorioDoPadraoDeManejo {
  return { ler: () => lerDocumentoDoPadraoDeManejo(cliente), salvar: recusarEscrita };
}
