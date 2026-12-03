import type { CanalDaEntrega } from '@central/aplicacao';
import { criarDiaDaFazenda, falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';

const PUBLICADOR_FORA_DO_ALCANCE = 'Equipe Máxima';

type Pedido = Parameters<CanalDaEntrega['resumir']>[0];

function lerVersao(cliente: ClienteSupabase, pedido: Pedido) {
  const consulta = cliente
    .from('documento_versao')
    .select('vigente_desde, publicado_por, documento!documento_versao_documento_id_fk!inner (fazenda_id, tipo, ano)')
    .eq('documento.fazenda_id', pedido.fazendaId)
    .eq('documento.tipo', pedido.tipo)
    .eq('numero', pedido.versao)
    .eq('estado', 'publicada');
  const doAno = pedido.tipo === 'carga_suporte' ? consulta : consulta.eq('documento.ano', pedido.ano);
  return doAno.limit(1).maybeSingle();
}

async function nomeDoPublicador(cliente: ClienteSupabase, usuarioId: string | null): Promise<string> {
  if (usuarioId === null) return PUBLICADOR_FORA_DO_ALCANCE;
  const lido = await cliente.from('usuario').select('nome').eq('id', usuarioId).maybeSingle();
  return lido.data?.nome ?? PUBLICADOR_FORA_DO_ALCANCE;
}

export function criarResumoDaEntrega(cliente: ClienteSupabase): CanalDaEntrega['resumir'] {
  return async (pedido) => {
    const [fazenda, versao] = await Promise.all([
      cliente.from('fazenda').select('nome, cliente (nome)').eq('id', pedido.fazendaId).maybeSingle(),
      lerVersao(cliente, pedido),
    ]);
    if (fazenda.error !== null) return falha(falhaDaConsulta(fazenda.status));
    if (versao.error !== null) return falha(falhaDaConsulta(versao.status));
    if (fazenda.data === null) return falha({ codigo: 'sem_permissao' });
    if (versao.data === null) return falha({ codigo: 'versao_nao_publicada' });
    const publicadaEm = criarDiaDaFazenda(versao.data.vigente_desde ?? '');
    if (!publicadaEm.ok) return falha({ codigo: 'falha_no_servidor' });
    return sucesso({
      cliente: fazenda.data.cliente.nome,
      fazenda: fazenda.data.nome,
      publicadaPor: await nomeDoPublicador(cliente, versao.data.publicado_por),
      publicadaEm: publicadaEm.valor,
    });
  };
}
