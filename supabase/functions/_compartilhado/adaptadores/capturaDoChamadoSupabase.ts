import { falha, sucesso, type Resultado } from '@central/dominio';
import { BUCKET_DOS_ANEXOS } from './anexosDoServidor.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import type { EntradaDaCaptura, FalhaDosChamados } from '../chamadosDoServidor.ts';

const VALIDADE_DA_URL_EM_SEGUNDOS = 600;

async function souDoSuporte(
  cliente: ClienteDoServidor,
  usuarioId: string,
): Promise<Resultado<boolean, FalhaDosChamados>> {
  const { data, error, status } = await cliente
    .from('equipe_maxima')
    .select('id')
    .eq('usuario_id', usuarioId)
    .eq('papel', 'suporte')
    .eq('ativo', true)
    .limit(1);
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(data.length > 0);
}

async function recusaDoLeitor(cliente: ClienteDoServidor, entrada: EntradaDaCaptura): Promise<FalhaDosChamados | null> {
  const chamado = await cliente.from('chamado').select('autor_id').eq('id', entrada.chamadoId).maybeSingle();
  if (chamado.error !== null) return falhaDoSupabase(chamado.status);
  if (chamado.data === null) return { codigo: 'chamado_nao_encontrado' };
  if (chamado.data.autor_id === entrada.usuarioId) return null;
  const suporte = await souDoSuporte(cliente, entrada.usuarioId);
  if (!suporte.ok) return suporte.erro;
  return suporte.valor ? null : { codigo: 'chamado_de_outra_pessoa' };
}

export async function lerCapturaDoChamado(
  cliente: ClienteDoServidor,
  entrada: EntradaDaCaptura,
): Promise<Resultado<{ readonly url: string | null }, FalhaDosChamados>> {
  const recusa = await recusaDoLeitor(cliente, entrada);
  if (recusa !== null) return falha(recusa);
  const anexo = await cliente
    .from('anexo')
    .select('caminho')
    .eq('dono_tipo', 'chamado')
    .eq('dono_id', entrada.chamadoId)
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (anexo.error !== null) return falha(falhaDoSupabase(anexo.status));
  if (anexo.data === null) return sucesso({ url: null });
  const assinada = await cliente.storage
    .from(BUCKET_DOS_ANEXOS)
    .createSignedUrl(anexo.data.caminho, VALIDADE_DA_URL_EM_SEGUNDOS);
  if (assinada.error !== null) return falha({ codigo: 'falha_no_servidor' });
  return sucesso({ url: assinada.data.signedUrl });
}
