import type { AnexoGuardadoNaResposta } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export const BUCKET_DOS_ANEXOS = 'anexos';

export type PedidoDeAnexo = {
  readonly usuarioId: string;
  readonly anexoId: string;
  readonly donoTipo: 'despesa' | 'chamado';
  readonly donoId: string;
  readonly jpeg: Uint8Array;
};

export type FalhaDoAnexo = { readonly codigo: string };

export type GuardarAnexoDoServidor = (
  pedido: PedidoDeAnexo,
) => Promise<Resultado<AnexoGuardadoNaResposta, FalhaDoAnexo>>;

const TIPO_DO_JPEG = 'image/jpeg';
const MAXIMO_DE_BYTES = 2_097_152;
const TAMANHO_DO_MARCADOR = 3;
const MARCADOR_DO_JPEG = [0xff, 0xd8, 0xff] as const;
const JA_EXISTE = '409';
const LINHA_JA_EXISTE = '23505';
const SITUACOES_QUE_ACEITAM_ANEXO: ReadonlySet<string> = new Set(['lancada', 'recusada']);

export function caminhoDoAnexo(pedido: Pick<PedidoDeAnexo, 'donoTipo' | 'donoId' | 'anexoId'>): string {
  return `${pedido.donoTipo}/${pedido.donoId}/${pedido.anexoId}.jpg`;
}

function recusaDoJpeg(jpeg: Uint8Array): FalhaDoAnexo | null {
  if (jpeg.length > MAXIMO_DE_BYTES) return { codigo: 'anexo_grande_demais' };
  if (jpeg.length < TAMANHO_DO_MARCADOR) return { codigo: 'anexo_invalido' };
  const assinatura = MARCADOR_DO_JPEG.every((byte, posicao) => jpeg[posicao] === byte);
  return assinatura ? null : { codigo: 'anexo_invalido' };
}

async function recusaDoChamado(cliente: ClienteDoServidor, pedido: PedidoDeAnexo): Promise<FalhaDoAnexo | null> {
  const { data, error, status } = await cliente
    .from('chamado')
    .select('autor_id, situacao')
    .eq('id', pedido.donoId)
    .maybeSingle();
  if (error !== null) return falhaDoSupabase(status);
  if (data === null) return { codigo: 'chamado_nao_encontrado' };
  if (data.autor_id !== pedido.usuarioId) return { codigo: 'chamado_de_outra_pessoa' };
  if (data.situacao !== 'aberto') return { codigo: 'chamado_ja_respondido' };
  const outra = await cliente
    .from('anexo')
    .select('id')
    .eq('dono_tipo', 'chamado')
    .eq('dono_id', pedido.donoId)
    .neq('id', pedido.anexoId)
    .limit(1);
  if (outra.error !== null) return falhaDoSupabase(outra.status);
  return outra.data.length > 0 ? { codigo: 'chamado_ja_tem_captura' } : null;
}

async function recusaDoDono(cliente: ClienteDoServidor, pedido: PedidoDeAnexo): Promise<FalhaDoAnexo | null> {
  if (pedido.donoTipo === 'chamado') return recusaDoChamado(cliente, pedido);
  const { data, error, status } = await cliente
    .from('despesa_do_consultor')
    .select('consultor_id, situacao')
    .eq('id', pedido.donoId)
    .maybeSingle();
  if (error !== null) return falhaDoSupabase(status);
  if (data === null) return null;
  if (data.consultor_id !== pedido.usuarioId) return { codigo: 'anexo_de_outra_pessoa' };
  if (!SITUACOES_QUE_ACEITAM_ANEXO.has(data.situacao)) return { codigo: 'despesa_ja_enviada' };
  return null;
}

function jaExiste(erro: object): boolean {
  return String(Reflect.get(erro, 'statusCode')) === JA_EXISTE || String(Reflect.get(erro, 'status')) === JA_EXISTE;
}

function repeticao(caminhoGuardado: string, caminhoEsperado: string): Resultado<AnexoGuardadoNaResposta, FalhaDoAnexo> {
  if (caminhoGuardado !== caminhoEsperado) return falha({ codigo: 'anexo_de_outra_pessoa' });
  return sucesso({ caminho: caminhoEsperado, repeticao: 'ja_guardada' });
}

async function gravarAnexo(
  cliente: ClienteDoServidor,
  pedido: PedidoDeAnexo,
): Promise<Resultado<AnexoGuardadoNaResposta, FalhaDoAnexo>> {
  const caminho = caminhoDoAnexo(pedido);
  const existente = await cliente.from('anexo').select('caminho').eq('id', pedido.anexoId).maybeSingle();
  if (existente.error !== null) return falha({ codigo: 'falha_no_servidor' });
  if (existente.data !== null) return repeticao(existente.data.caminho, caminho);
  const enviado = await cliente.storage
    .from(BUCKET_DOS_ANEXOS)
    .upload(caminho, pedido.jpeg, { contentType: TIPO_DO_JPEG, upsert: false });
  if (enviado.error !== null && !jaExiste(enviado.error)) return falha({ codigo: 'falha_no_servidor' });
  const { error } = await cliente.from('anexo').insert({
    id: pedido.anexoId,
    dono_tipo: pedido.donoTipo,
    dono_id: pedido.donoId,
    caminho,
    bytes: pedido.jpeg.length,
    enviado_por: pedido.usuarioId,
  });
  if (error === null) return sucesso({ caminho, repeticao: 'primeira_vez' });
  if (error.code === LINHA_JA_EXISTE) return sucesso({ caminho, repeticao: 'ja_guardada' });
  return falha({ codigo: 'falha_no_servidor' });
}

export function criarArmazenamentoDosAnexos(cliente: ClienteDoServidor): GuardarAnexoDoServidor {
  return async (pedido) => {
    const recusa = recusaDoJpeg(pedido.jpeg);
    if (recusa !== null) return falha(recusa);
    const dono = await recusaDoDono(cliente, pedido);
    if (dono !== null) return falha(dono);
    return gravarAnexo(cliente, pedido);
  };
}
