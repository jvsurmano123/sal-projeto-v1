import { esquemaDeRespostaDaFuncao, esquemaDoRelatorioDoHistorico, type PedidoDeRelatorio } from '@central/contratos';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { clienteSupabaseCompartilhado } from '../supabase/clienteSupabase.ts';
import { lerAmbienteDoBuild } from '../../app/ambiente.ts';

const FUNCAO = 'exportar-relatorio';
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoRelatorioDoHistorico);

export type RelatorioBaixado = { readonly nome: string; readonly pdf: Uint8Array; readonly linhas: number };

export type FalhaDoRelatorio = 'sem_permissao' | 'sem_conexao' | 'falha_no_servidor';

function bytesDoBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (caractere) => caractere.charCodeAt(0));
}

export async function exportarRelatorioDoHistorico(
  pedido: PedidoDeRelatorio,
): Promise<
  { readonly ok: true; readonly valor: RelatorioBaixado } | { readonly ok: false; readonly codigo: FalhaDoRelatorio }
> {
  const cliente = clienteSupabaseCompartilhado(lerAmbienteDoBuild().supabase);
  const chamada = await cliente.functions.invoke<unknown>(FUNCAO, { body: { ...pedido } });
  if (chamada.error !== null) {
    const contexto: unknown = chamada.error instanceof FunctionsHttpError ? chamada.error.context : undefined;
    if (contexto instanceof Response) {
      const corpo: unknown = await contexto.json().catch(() => undefined);
      const lida = esquemaDaResposta.safeParse(corpo);
      if (lida.success && !lida.data.ok && lida.data.erros[0]?.codigo === 'sem_vinculo_com_a_fazenda') {
        return { ok: false as const, codigo: 'sem_permissao' };
      }
    }
    return { ok: false as const, codigo: 'falha_no_servidor' };
  }
  const lida = esquemaDaResposta.safeParse(chamada.data);
  if (!lida.success || !lida.data.ok) return { ok: false as const, codigo: 'falha_no_servidor' };
  return {
    ok: true as const,
    valor: {
      nome: lida.data.dados.nome,
      pdf: bytesDoBase64(lida.data.dados.pdfEmBase64),
      linhas: lida.data.dados.linhas,
    },
  };
}

export function baixarPdfDoHistorico(relatorio: RelatorioBaixado): void {
  const blob = new Blob([relatorio.pdf.slice()], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const ancora = document.createElement('a');
  ancora.href = url;
  ancora.download = relatorio.nome;
  ancora.click();
  URL.revokeObjectURL(url);
}
