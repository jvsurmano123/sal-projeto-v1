import { criarFracao, falha, sucesso, type Resultado } from '@central/dominio';
import type { FalhaDeConexao, LeitorDePadroes, MetasDaLotacao, PadroesVigentes } from '@central/aplicacao';
import type { ClienteSupabase } from './clienteSupabase';
import {
  ajusteDaFazendaDasLinhas,
  COLUNAS_DA_CATEGORIA,
  COLUNAS_DA_CURVA_DE_GANHO,
  COLUNAS_DA_FORRAGEIRA,
  COLUNAS_DA_VERSAO_DO_PADRAO,
  COLUNAS_DO_AJUSTE_DA_FAZENDA,
  COLUNAS_DO_MANEJO,
  COLUNAS_DO_TAMANHO_MAXIMO,
  curvasDeGanhoDasLinhas,
  forrageirasDasLinhas,
  manejoDaLinha,
  tamanhoMaximoDasLinhas,
  uaDeReferenciaDasLinhas,
  versoesVigentesDasLinhas,
  type VersoesVigentesDosPadroes,
} from './linhasDosPadroes';
import { lerResposta } from './respostaDaLeitura';

const META_DE_PASTOS_DENTRO_DO_SUPORTE = 0.9;
const META_DE_LOTES_ADEQUADOS = 0.97;

function metasDaMetodologia(): Resultado<MetasDaLotacao, FalhaDeConexao> {
  const pastosDentroDoSuporte = criarFracao(META_DE_PASTOS_DENTRO_DO_SUPORTE);
  const lotesAdequados = criarFracao(META_DE_LOTES_ADEQUADOS);
  if (!pastosDentroDoSuporte.ok || !lotesAdequados.ok) {
    return falha({ codigo: 'falha_no_servidor' });
  }
  return sucesso({ pastosDentroDoSuporte: pastosDentroDoSuporte.valor, lotesAdequados: lotesAdequados.valor });
}

async function lerVersoesVigentes(cliente: ClienteSupabase) {
  return lerResposta(
    await cliente.from('padrao_versao').select(COLUNAS_DA_VERSAO_DO_PADRAO).eq('estado', 'publicada'),
    versoesVigentesDasLinhas,
  );
}

async function lerDasVersoes(cliente: ClienteSupabase, versoes: VersoesVigentesDosPadroes) {
  const manejoId = versoes.parametros_manejo.id;
  const [forrageiras, manejo, tamanho, curvas, categorias] = await Promise.all([
    cliente.from('forrageira').select(COLUNAS_DA_FORRAGEIRA).eq('padrao_versao_id', versoes.forrageiras.id),
    cliente.from('parametro_manejo').select(COLUNAS_DO_MANEJO).eq('padrao_versao_id', manejoId).single(),
    cliente.from('tamanho_maximo_lote').select(COLUNAS_DO_TAMANHO_MAXIMO).eq('padrao_versao_id', manejoId),
    cliente.from('curva_ganho').select(COLUNAS_DA_CURVA_DE_GANHO).eq('padrao_versao_id', manejoId),
    cliente
      .from('categoria_animal')
      .select(COLUNAS_DA_CATEGORIA)
      .eq('padrao_versao_id', versoes.categorias.id)
      .eq('tecnica', false),
  ]);
  return {
    forrageiras: lerResposta(forrageiras, forrageirasDasLinhas),
    manejo: lerResposta(manejo, manejoDaLinha),
    tamanho: lerResposta(tamanho, tamanhoMaximoDasLinhas),
    curvas: lerResposta(curvas, curvasDeGanhoDasLinhas),
    categorias: lerResposta(categorias, uaDeReferenciaDasLinhas),
  };
}

async function lerPadroesVigentes(cliente: ClienteSupabase): Promise<Resultado<PadroesVigentes, FalhaDeConexao>> {
  const versoes = await lerVersoesVigentes(cliente);
  if (!versoes.ok) return versoes;
  const { forrageiras, manejo, tamanho, curvas, categorias } = await lerDasVersoes(cliente, versoes.valor);
  const metas = metasDaMetodologia();
  if (!forrageiras.ok) return forrageiras;
  if (!manejo.ok) return manejo;
  if (!tamanho.ok) return tamanho;
  if (!curvas.ok) return curvas;
  if (!categorias.ok) return categorias;
  if (!metas.ok) return metas;
  return sucesso({
    forrageiras: { versao: versoes.valor.forrageiras.numero, parametros: forrageiras.valor },
    parametrosDeManejo: {
      versao: versoes.valor.parametros_manejo.numero,
      manejo: manejo.valor,
      tamanhoMaximoDeLote: tamanho.valor,
      metas: metas.valor,
      curvasDeGanho: curvas.valor,
    },
    categorias: { versao: versoes.valor.categorias.numero, uaDeReferencia: categorias.valor },
  });
}

export function criarLeitorDePadroesSupabase(cliente: ClienteSupabase) {
  return {
    lerPadroesVigentes: () => lerPadroesVigentes(cliente),
    lerAjusteDaFazenda: async (fazendaId) =>
      lerResposta(
        await cliente
          .from('padrao_ajuste_fazenda')
          .select(COLUNAS_DO_AJUSTE_DA_FAZENDA)
          .eq('fazenda_id', fazendaId)
          .eq('padrao_tipo', 'parametros_manejo')
          .is('pasto_id', null)
          .eq('ativo', true)
          .order('chave'),
        ajusteDaFazendaDasLinhas,
      ),
  } satisfies LeitorDePadroes;
}
