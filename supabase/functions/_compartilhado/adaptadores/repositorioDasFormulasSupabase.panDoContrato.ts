import type { ClienteDoContrato } from './repositorioDasFormulasSupabase.ids.ts';
import { exigir, novoIdDoContrato } from './repositorioDasFormulasSupabase.ids.ts';

export type OrigemDoPan = {
  readonly fazendaId: string;
  readonly autorId: string;
  readonly insumoId: string;
};

async function criarSuplemento(cliente: ClienteDoContrato, origem: OrigemDoPan): Promise<string> {
  const suplementoId = novoIdDoContrato();
  const { error } = await cliente.from('suplemento').insert({
    id: suplementoId,
    fazenda_id: origem.fazendaId,
    nome: 'Suplemento do PAN do contrato',
    tipo: 'mineral',
    consumo_referencia_g: 90,
  });
  exigir(error);
  return suplementoId;
}

async function criarIngredienteDaFormula(
  cliente: ClienteDoContrato,
  ingrediente: { readonly fazendaId: string; readonly formulaVersaoId: string; readonly insumoId: string },
): Promise<void> {
  const { error } = await cliente.from('formula_ingrediente').insert({
    id: novoIdDoContrato(),
    fazenda_id: ingrediente.fazendaId,
    formula_versao_id: ingrediente.formulaVersaoId,
    insumo_fazenda_id: ingrediente.insumoId,
    inclusao: 1,
  });
  exigir(error);
}

async function criarFormulaComVersao(
  cliente: ClienteDoContrato,
  origem: OrigemDoPan & { readonly suplementoId: string },
): Promise<string> {
  const formulaId = novoIdDoContrato();
  const formulaVersaoId = novoIdDoContrato();
  const { error: erroDaFormula } = await cliente
    .from('formula')
    .insert({ id: formulaId, fazenda_id: origem.fazendaId, suplemento_id: origem.suplementoId });
  exigir(erroDaFormula);
  const { error: erroDaVersao } = await cliente.from('formula_versao').insert({
    id: formulaVersaoId,
    fazenda_id: origem.fazendaId,
    formula_id: formulaId,
    numero: 1,
    vigente_desde: '2026-11-01',
    motivo: 'importacao',
    autor_id: origem.autorId,
  });
  exigir(erroDaVersao);
  await criarIngredienteDaFormula(cliente, { ...origem, formulaVersaoId });
  return formulaVersaoId;
}

async function criarRascunhoDoPan(
  cliente: ClienteDoContrato,
  documento: OrigemDoPan & { readonly suplementoId: string; readonly formulaVersaoId: string },
): Promise<{ readonly documentoId: string; readonly documentoVersaoId: string }> {
  const documentoId = novoIdDoContrato();
  const documentoVersaoId = novoIdDoContrato();
  const { error: erroDoDocumento } = await cliente
    .from('documento')
    .insert({ id: documentoId, fazenda_id: documento.fazendaId, tipo: 'pan', ano: 2026 });
  exigir(erroDoDocumento);
  const { error: erroDaVersao } = await cliente.from('documento_versao').insert({
    id: documentoVersaoId,
    fazenda_id: documento.fazendaId,
    documento_id: documentoId,
    numero: 1,
  });
  exigir(erroDaVersao);
  const { error: erroDoSuplemento } = await cliente.from('pan_suplemento').insert({
    id: novoIdDoContrato(),
    fazenda_id: documento.fazendaId,
    documento_versao_id: documentoVersaoId,
    suplemento_id: documento.suplementoId,
    formula_versao_id: documento.formulaVersaoId,
  });
  exigir(erroDoSuplemento);
  return { documentoId, documentoVersaoId };
}

async function publicarDocumentoDoPan(
  cliente: ClienteDoContrato,
  documento: { readonly documentoId: string; readonly documentoVersaoId: string; readonly autorId: string },
): Promise<void> {
  const { error: erroDaVersao } = await cliente
    .from('documento_versao')
    .update({
      estado: 'publicada',
      vigente_desde: '2026-11-01',
      publicado_por: documento.autorId,
      publicado_em: '2026-11-01T12:00:00.000Z',
    })
    .eq('id', documento.documentoVersaoId);
  exigir(erroDaVersao);
  const { error: erroDoDocumento } = await cliente
    .from('documento')
    .update({ estado: 'publicado', versao_publicada_id: documento.documentoVersaoId })
    .eq('id', documento.documentoId);
  exigir(erroDoDocumento);
}

export async function criarSuplementoDoPan(cliente: ClienteDoContrato, origem: OrigemDoPan): Promise<string> {
  const suplementoId = await criarSuplemento(cliente, origem);
  const formulaVersaoId = await criarFormulaComVersao(cliente, { ...origem, suplementoId });
  const documento = await criarRascunhoDoPan(cliente, { ...origem, suplementoId, formulaVersaoId });
  await publicarDocumentoDoPan(cliente, { ...documento, autorId: origem.autorId });
  return suplementoId;
}
