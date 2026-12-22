import { falha, sucesso, type Resultado } from '@central/dominio';
import type {
  EntregaDoRelatorioDaVisita,
  FalhaDoRelatorio,
  RelatorioEntregue,
} from '../../funcionalidades/entrega/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { chamarFuncao } from './nucleo/chamarFuncao.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const FUNCAO = 'entregar-documento';
const SEM_PERMISSAO = new Set(['sem_vinculo_com_a_fazenda', 'acao_fora_do_perfil', 'nao_autenticado', 'sem_permissao']);

type Lido<T> = Resultado<T, FalhaDoRelatorio>;

export function falhaDoRelatorio(codigo: string): FalhaDoRelatorio {
  if (codigo === 'visita_sem_checkout' || codigo === 'visita_inexistente') return { codigo };
  if (codigo === 'sem_conexao') return { codigo };
  return SEM_PERMISSAO.has(codigo) ? { codigo: 'sem_permissao' } : { codigo: 'falha_no_servidor' };
}

type VersaoLida = { readonly id: string; readonly numero: number };
type EntregaLida = { readonly documento_versao_id: string; readonly entregue_em: string };

export function ultimaEntregaDoRelatorio(
  versoes: ReadonlyArray<VersaoLida>,
  entregas: ReadonlyArray<EntregaLida>,
): RelatorioEntregue | null {
  const ultima = entregas.toSorted((a, b) => b.entregue_em.localeCompare(a.entregue_em))[0];
  const versao = versoes.find((linha) => linha.id === ultima?.documento_versao_id);
  if (ultima === undefined || versao === undefined) return null;
  return { versao: versao.numero, entregueEm: ultima.entregue_em };
}

export async function lerEntregaDoRelatorio(
  cliente: ClienteSupabase,
  visitaId: string,
): Promise<Lido<RelatorioEntregue | null>> {
  const documento = await cliente.from('documento').select('id').eq('visita_id', visitaId).maybeSingle();
  if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
  if (documento.data === null) return sucesso(null);
  const versoes = await cliente.from('documento_versao').select('id, numero').eq('documento_id', documento.data.id);
  if (versoes.error !== null) return falha(falhaDaConsulta(versoes.status));
  const ids = versoes.data.map((versao) => versao.id);
  if (ids.length === 0) return sucesso(null);
  const entregas = await cliente
    .from('entrega')
    .select('documento_versao_id, entregue_em')
    .in('documento_versao_id', ids);
  if (entregas.error !== null) return falha(falhaDaConsulta(entregas.status));
  return sucesso(ultimaEntregaDoRelatorio(versoes.data, entregas.data));
}

export function criarEntregaDoRelatorioSupabase(cliente: ClienteSupabase): EntregaDoRelatorioDaVisita {
  const ler = (visitaId: string) => lerEntregaDoRelatorio(cliente, visitaId);
  return {
    ler,
    entregar: async ({ fazendaId, visitaId, comentario, entregaId }) => {
      const feito = await chamarFuncao(cliente, FUNCAO, {
        tipo: 'relatorio_visita',
        fazendaId,
        visitaId,
        modo: 'entrega',
        comentario,
        entregaId,
      });
      if (!feito.ok) return falha(falhaDoRelatorio(feito.erro.codigo));
      const lida = await ler(visitaId);
      if (!lida.ok) return lida;
      return lida.valor === null ? falha({ codigo: 'falha_no_servidor' }) : sucesso(lida.valor);
    },
  };
}
