import type {
  Leitura,
  LeitorDoPadraoDoPasto,
  RepositorioDeAjustesDaFazenda,
  RepositorioDoPadraoDeManejo,
} from '@central/aplicacao';
import {
  criarParametrosDaForrageira,
  criarParametrosDeManejo,
  ErroInterno,
  falha,
  parametrosDeManejoDaFazenda,
  sucesso,
  versaoVigente,
  type ParametrosDaForrageira,
  type ParametrosDeManejo,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export type FontesDoManejo = {
  readonly padroes: Pick<RepositorioDoPadraoDeManejo, 'ler'>;
  readonly ajustes: Pick<RepositorioDeAjustesDaFazenda, 'ler'>;
};

type LinhaDaForrageira = {
  readonly codigo: string;
  readonly producao_potencial_kg_ms_ha: number;
  readonly diferimento_kg_ms_ha: number;
  readonly densidade_kg_ms_cm: number;
  readonly dias_safra: number;
  readonly altura_entrada_cm: number | null;
  readonly altura_saida_cm: number | null;
};

const COLUNAS_DA_FORRAGEIRA =
  'codigo, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha, densidade_kg_ms_cm, dias_safra, altura_entrada_cm, altura_saida_cm';

function forrageiraDaLinha(linha: LinhaDaForrageira): ParametrosDaForrageira {
  const alturas =
    linha.altura_entrada_cm === null || linha.altura_saida_cm === null
      ? 'sem_altura'
      : { entradaEmCm: linha.altura_entrada_cm, saidaEmCm: linha.altura_saida_cm };
  const forrageira = criarParametrosDaForrageira({
    producaoPotencial: linha.producao_potencial_kg_ms_ha,
    diferimento: linha.diferimento_kg_ms_ha,
    densidadeEmKgMsPorCm: linha.densidade_kg_ms_cm,
    diasDeSafra: linha.dias_safra,
    alturas,
  });
  if (!forrageira.ok) throw new ErroInterno(`forrageira ${linha.codigo} fora da regra: ${forrageira.erro.codigo}`);
  return forrageira.valor;
}

async function lerForrageira(cliente: ClienteDoServidor, codigo: string): Leitura<ParametrosDaForrageira | null> {
  const versao = await cliente
    .from('padrao_versao')
    .select('id')
    .eq('tipo', 'forrageiras')
    .eq('estado', 'publicada')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (versao.error !== null) return falha(falhaDoSupabase(versao.status));
  if (versao.data === null) return sucesso(null);
  const linha = await cliente
    .from('forrageira')
    .select(COLUNAS_DA_FORRAGEIRA)
    .eq('padrao_versao_id', versao.data.id)
    .eq('codigo', codigo)
    .maybeSingle();
  if (linha.error !== null) return falha(falhaDoSupabase(linha.status));
  return sucesso(linha.data === null ? null : forrageiraDaLinha(linha.data));
}

async function lerManejoDaFazenda(fontes: FontesDoManejo, fazendaId: string): Leitura<ParametrosDeManejo> {
  const [documento, ajuste] = await Promise.all([fontes.padroes.ler(), fontes.ajustes.ler(fazendaId)]);
  if (!documento.ok) return documento;
  if (!ajuste.ok) return ajuste;
  const vigente = documento.valor === null ? undefined : versaoVigente(documento.valor);
  if (vigente === undefined) throw new ErroInterno('padrão de manejo sem versão publicada');
  const padrao = criarParametrosDeManejo(vigente.conteudo.parametros);
  if (!padrao.ok) throw new ErroInterno(`padrão de manejo vigente fora da regra: ${padrao.erro.codigo}`);
  const manejo = parametrosDeManejoDaFazenda(padrao.valor, ajuste.valor?.ajuste);
  if (!manejo.ok) throw new ErroInterno(`ajuste da fazenda ${fazendaId} fora da regra: ${manejo.erro.codigo}`);
  return sucesso(manejo.valor);
}

export function criarLeitorDoPadraoDoPastoSupabase(
  cliente: ClienteDoServidor,
  fontes: FontesDoManejo,
): LeitorDoPadraoDoPasto {
  return {
    lerPadraoDoPasto: async (fazendaId, forrageiraId) => {
      const forrageira = await lerForrageira(cliente, forrageiraId);
      if (!forrageira.ok) return forrageira;
      if (forrageira.valor === null) return sucesso(null);
      const manejo = await lerManejoDaFazenda(fontes, fazendaId);
      if (!manejo.ok) return manejo;
      return sucesso({ forrageira: forrageira.valor, manejoDaFazenda: manejo.valor });
    },
  };
}
