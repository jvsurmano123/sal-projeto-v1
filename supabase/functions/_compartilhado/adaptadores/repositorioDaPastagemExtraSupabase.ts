import type {
  AreaIntegradaGravada,
  AreaIntegradaParaGravar,
  ChaveReutilizada,
  FalhaDeConexao,
  RepositorioDaPastagemExtra,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const CHAVE_JA_USADA_COM_OUTRO_CONTEUDO = '23505';
const DIA_NO_FUTURO = '22008';
const PERIODO_SOBREPOSTO = '23P01';

function falhaDaGravacao(codigoDoBanco: string, status: number): FalhaDeConexao | ChaveReutilizada {
  return codigoDoBanco === CHAVE_JA_USADA_COM_OUTRO_CONTEUDO
    ? { codigo: 'chave_reutilizada' }
    : falhaDoSupabase(status);
}

function areaDaGravacao(area: AreaIntegradaParaGravar, gravadaEm: string): AreaIntegradaGravada {
  return {
    id: area.chave,
    fazendaId: area.fazendaId,
    nome: area.nome,
    origem: area.origem,
    tipo: area.tipo,
    areaHa: area.areaHa,
    kgMsPorHa: area.kgMsPorHa,
    meses: [...area.meses],
    gravadaEm,
  };
}

function guardarAreaIntegrada(cliente: ClienteDoServidor): RepositorioDaPastagemExtra['guardarAreaIntegrada'] {
  return async (area) => {
    const { error, status } = await cliente.rpc('guardar_area_integrada', {
      p_chave: area.chave,
      p_fazenda_id: area.fazendaId,
      p_nome: area.nome,
      p_origem: area.origem,
      p_tipo: area.tipo,
      p_area_ha: area.areaHa,
      p_kg_ms_por_ha: area.kgMsPorHa,
      p_meses: [...area.meses],
      p_autor_id: area.autorId,
    });
    if (error !== null) return falha(falhaDaGravacao(error.code, status));
    const lida = await cliente.from('area_integrada').select('criado_em').eq('id', area.chave).maybeSingle();
    if (lida.error !== null || lida.data === null) return falha(falhaDoSupabase(lida.status));
    return sucesso(areaDaGravacao(area, new Date(lida.data.criado_em).toISOString()));
  };
}

function registrarChuva(cliente: ClienteDoServidor): RepositorioDaPastagemExtra['registrarChuva'] {
  return async (chuva) => {
    const { data, error, status } = await cliente.rpc('registrar_chuva', {
      p_chave: chuva.chave,
      p_fazenda_id: chuva.fazendaId,
      p_dia: chuva.dia,
      p_leituras: chuva.leituras.map(({ pluviometroId, milimetros }) => ({ pluviometroId, milimetros })),
      p_autor_id: chuva.autorId,
    });
    if (error?.code === DIA_NO_FUTURO) return falha({ codigo: 'chuva_invalida', campo: 'dia' });
    if (error !== null) return falha(falhaDaGravacao(error.code, status));
    return sucesso({ fazendaId: chuva.fazendaId, dia: chuva.dia, registradaEm: new Date(data).toISOString() });
  };
}

function guardarVedacaoPlanejada(cliente: ClienteDoServidor): RepositorioDaPastagemExtra['guardarVedacaoPlanejada'] {
  return async (vedacao) => {
    const { data, error, status } = await cliente.rpc('guardar_vedacao_planejada', {
      p_chave: vedacao.chave,
      p_fazenda_id: vedacao.fazendaId,
      p_pasto_id: vedacao.pastoId,
      p_inicio: vedacao.inicio,
      p_fim: vedacao.fim,
      p_motivo: vedacao.motivo,
      p_autor_id: vedacao.autorId,
    });
    if (error?.code === PERIODO_SOBREPOSTO) return falha({ codigo: 'vedacao_planejada_invalida', campo: 'periodo' });
    if (error !== null) return falha(falhaDaGravacao(error.code, status));
    return sucesso({
      fazendaId: vedacao.fazendaId,
      pastoId: vedacao.pastoId,
      inicio: vedacao.inicio,
      fim: vedacao.fim,
      motivo: vedacao.motivo,
      gravadaEm: new Date(data).toISOString(),
    });
  };
}

export function criarRepositorioDaPastagemExtraSupabase(cliente: ClienteDoServidor): RepositorioDaPastagemExtra {
  return {
    guardarAreaIntegrada: guardarAreaIntegrada(cliente),
    registrarChuva: registrarChuva(cliente),
    guardarVedacaoPlanejada: guardarVedacaoPlanejada(cliente),
  };
}
