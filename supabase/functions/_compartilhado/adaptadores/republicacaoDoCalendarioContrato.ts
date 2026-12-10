import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { D2 } from './idsDoD2Contrato.ts';

async function criarVersaoRascunho(cliente: ClienteDoServidor): Promise<void> {
  const versao = await cliente.from('documento_versao').insert({
    id: D2.calendarioV2Versao,
    fazenda_id: D2.fazenda,
    documento_id: D2.calendario,
    numero: 2,
    estado: 'rascunho',
    regra_versao: 'contrato',
  });
  if (versao.error !== null) throw new Error(`D2.4: ${versao.error.message}`);
}

async function criarItensDaV2(cliente: ClienteDoServidor, categoriaId: string): Promise<void> {
  for (const item of [
    { id: D2.itemRepublicadoMesmo, mes: 11 },
    { id: D2.itemRepublicadoMudado, mes: 10 },
  ]) {
    const criado = await cliente.from('calendario_sanitario_item').insert({
      id: item.id,
      fazenda_id: D2.fazenda,
      documento_versao_id: D2.calendarioV2Versao,
      categoria_id: categoriaId,
      mes: item.mes,
      produto_id: D2.insumo,
      dose: 5,
      unidade_dose: 'ml',
      obrigatorio: true,
    });
    if (criado.error !== null) throw new Error(`D2.4: ${criado.error.message}`);
  }
}

async function publicarVersaoV2(cliente: ClienteDoServidor, autor: string): Promise<void> {
  const publicada = await cliente
    .from('documento_versao')
    .update({
      estado: 'publicada',
      vigente_desde: '2026-01-01',
      publicado_por: autor,
      publicado_em: '2026-12-10T12:00:00.000Z',
    })
    .eq('id', D2.calendarioV2Versao);
  if (publicada.error !== null) throw new Error(`D2.4: ${publicada.error.message}`);
  const documento = await cliente
    .from('documento')
    .update({ estado: 'publicado', versao_publicada_id: D2.calendarioV2Versao })
    .eq('id', D2.calendario);
  if (documento.error !== null) throw new Error(`D2.4: ${documento.error.message}`);
}

export async function republicarCalendario(
  cliente: ClienteDoServidor,
  autor: string,
  categoriaId: string,
): Promise<void> {
  await criarVersaoRascunho(cliente);
  await criarItensDaV2(cliente, categoriaId);
  await publicarVersaoV2(cliente, autor);
}
