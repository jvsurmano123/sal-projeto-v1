import type { LeitorDasAreasDoBalanco } from '@central/aplicacao';
import { falha, sucesso, type AreaIntegradaNoBalanco, type UsoDoMesDaArea } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const MESES_DO_ANO = 12;

type LinhaDaArea = { readonly area_ha: number; readonly kg_ms_por_ha: number; readonly meses: unknown };

function usoDoMes(valor: unknown): UsoDoMesDaArea {
  return valor === 'pastejo' || valor === 'lavoura' ? valor : 'livre';
}

function areaDoBalanco(linha: LinhaDaArea): AreaIntegradaNoBalanco {
  const meses: ReadonlyArray<unknown> =
    Array.isArray(linha.meses) && linha.meses.length === MESES_DO_ANO ? linha.meses.map((mes: unknown) => mes) : [];
  return {
    areaHa: Number(linha.area_ha),
    kgMsPorHa: Number(linha.kg_ms_por_ha),
    meses: Array.from({ length: MESES_DO_ANO }, (_, indice) => usoDoMes(meses[indice])),
  };
}

export function criarLeitorDasAreasDoBalancoSupabase(cliente: ClienteDoServidor): LeitorDasAreasDoBalanco {
  return async (fazendaId) => {
    const resposta = await cliente
      .from('area_integrada')
      .select('area_ha, kg_ms_por_ha, meses')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true);
    if (resposta.error !== null) return falha(falhaDoSupabase(resposta.status));
    return sucesso(resposta.data.map(areaDoBalanco));
  };
}
