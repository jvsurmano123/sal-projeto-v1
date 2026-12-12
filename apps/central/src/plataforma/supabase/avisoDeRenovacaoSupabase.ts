import type { LeitorDaGestao } from '@central/aplicacao';
import { falha, limitesDaRotinaDoPadrao, sucesso } from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

export function lerDiasDoAvisoDeRenovacao(
  cliente: ClienteSupabase,
): NonNullable<LeitorDaGestao['lerDiasDoAvisoDeRenovacao']> {
  return async () => {
    const versao = await cliente.from('padrao_versao_vigente').select('id').eq('tipo', 'alertas').maybeSingle();
    if (versao.error !== null) return falha(falhaDaConsulta(versao.status));
    if (versao.data === null) return sucesso(null);
    const documento = await cliente
      .from('padrao_documento')
      .select('conteudo')
      .eq('padrao_versao_id', versao.data.id)
      .maybeSingle();
    if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
    return sucesso(limitesDaRotinaDoPadrao(documento.data?.conteudo).renovacao?.dias ?? null);
  };
}
