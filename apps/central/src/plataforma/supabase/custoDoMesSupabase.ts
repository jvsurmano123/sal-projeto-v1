import {
  falha,
  sucesso,
  tempoPadraoPorTipoDeEntrega,
  type Resultado,
  type TempoPadraoDaEntrega,
} from '@central/dominio';
import type { LinhasDoCustoDoMes } from './cargaDaRegiao.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { todas, type FalhaDaConsultaDaGestao as Falha } from './consultaDaGestao.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

function ehTempoPadrao(valor: unknown): valor is TempoPadraoDaEntrega {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    typeof Reflect.get(valor, 'rotulo') === 'string' &&
    typeof Reflect.get(valor, 'horas') === 'string'
  );
}

function temposDoConteudo(conteudo: unknown): ReadonlyArray<TempoPadraoDaEntrega> {
  if (typeof conteudo !== 'object' || conteudo === null) return [];
  const tempos: unknown = Reflect.get(conteudo, 'tempos');
  return Array.isArray(tempos) ? tempos.filter(ehTempoPadrao) : [];
}

async function lerTemposDoPadrao(cliente: ClienteSupabase): Promise<Resultado<ReadonlyMap<string, number>, Falha>> {
  const versao = await cliente.from('padrao_versao_vigente').select('id').eq('tipo', 'saude').maybeSingle();
  if (versao.error !== null) return falha(falhaDaConsulta(versao.status));
  if (versao.data === null) return sucesso(new Map());
  const documento = await cliente
    .from('padrao_documento')
    .select('conteudo')
    .eq('padrao_versao_id', versao.data.id)
    .eq('padrao_tipo', 'saude')
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
  return sucesso(tempoPadraoPorTipoDeEntrega(temposDoConteudo(documento.data?.conteudo)));
}

function inicioDoMes(hoje: string) {
  return `${hoje.slice(0, 7)}-01`;
}

export async function lerCustoDoMes(
  cliente: ClienteSupabase,
  hoje: string,
): Promise<Resultado<LinhasDoCustoDoMes, Falha>> {
  const tempos = await lerTemposDoPadrao(cliente);
  if (!tempos.ok) return tempos;
  const [horas, despesas] = await Promise.all([
    cliente.rpc('custo_das_horas_por_cliente', {
      p_inicio: inicioDoMes(hoje),
      p_fim: hoje,
      p_horas_por_tipo: Object.fromEntries(tempos.valor),
    }),
    todas(
      cliente
        .from('despesa_custo_da_maxima_por_cliente')
        .select('cliente_id, repassado, absorvido')
        .eq('competencia', inicioDoMes(hoje)),
    ),
  ]);
  if (horas.error !== null) return falha(falhaDaConsulta(horas.status));
  if (!despesas.ok) return despesas;
  return sucesso({
    comPadraoDeTempo: tempos.valor.size > 0,
    horasValoradas: horas.data,
    despesas: despesas.valor.map((linha) => ({
      cliente_id: linha.cliente_id,
      repassado: linha.repassado ?? 0,
      absorvido: linha.absorvido ?? 0,
    })),
  });
}
