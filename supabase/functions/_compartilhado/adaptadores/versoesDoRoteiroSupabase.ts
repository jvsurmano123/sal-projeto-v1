import { versoesDoRoteiro } from '@central/contratos';
import {
  comPerguntasEscritas,
  ErroInterno,
  temRespostaDoCelular,
  type ItemDoRoteiro,
  type VersaoDoRoteiro,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

async function lerVersoesDoRoteiro(cliente: ClienteDoServidor): Promise<ReadonlyArray<VersaoDoRoteiro>> {
  const [versoes, documentos] = await Promise.all([
    cliente
      .from('padrao_versao')
      .select('id, publicado_em, vigente_desde')
      .eq('tipo', 'roteiro_visita')
      .eq('estado', 'publicada')
      .order('numero', { ascending: false }),
    cliente.from('padrao_documento').select('padrao_versao_id, conteudo').eq('padrao_tipo', 'roteiro_visita'),
  ]);
  if (versoes.error !== null) throw new ErroInterno(`falha ao ler as versões do roteiro: ${versoes.error.code}`);
  if (documentos.error !== null) throw new ErroInterno(`falha ao ler o roteiro publicado: ${documentos.error.code}`);
  return versoesDoRoteiro(versoes.data, documentos.data);
}

export async function roteiroComPerguntas(
  cliente: ClienteDoServidor,
  roteiro: ReadonlyArray<ItemDoRoteiro>,
): Promise<ReadonlyArray<ItemDoRoteiro>> {
  if (!temRespostaDoCelular(roteiro)) return roteiro;
  return comPerguntasEscritas(roteiro, await lerVersoesDoRoteiro(cliente));
}
