import { falha, relatorioJunto, sucesso, type RelatorioMudou, type Resultado } from '@central/dominio';
import type { CanalDaGestao, FalhaAoLerVisita, FalhaDoPedidoDeGestao, LeitorDaGestao } from '../portas.ts';

export type DependenciasDoRelatorioDaVisita = Pick<LeitorDaGestao, 'lerVisita'> &
  Pick<CanalDaGestao, 'enviarVisita'> & { readonly novoId: () => string };

export type RelatorioParaSalvar = { readonly visitaId: string; readonly lido: string; readonly editado: string };

export type FalhaAoSalvarRelatorio =
  FalhaAoLerVisita | FalhaDoPedidoDeGestao | RelatorioMudou | { readonly codigo: 'visita_nao_encontrada' };

export function criarSalvarRelatorioDaVisita({ lerVisita, enviarVisita, novoId }: DependenciasDoRelatorioDaVisita) {
  return async ({
    visitaId,
    lido,
    editado,
  }: RelatorioParaSalvar): Promise<Resultado<string, FalhaAoSalvarRelatorio>> => {
    const relida = await lerVisita(visitaId);
    if (!relida.ok) return relida;
    if (relida.valor === null) return falha({ codigo: 'visita_nao_encontrada' });
    const { relatorio: atual } = relida.valor;
    const junto = relatorioJunto({ lido, atual, editado });
    if (!junto.ok || junto.valor === atual) return junto;
    const comando = { tipo: 'salvar_relatorio', relatorio: junto.valor } as const;
    const enviado = await enviarVisita({ chave: novoId(), id: visitaId, comando });
    return enviado.ok ? sucesso(junto.valor) : enviado;
  };
}
