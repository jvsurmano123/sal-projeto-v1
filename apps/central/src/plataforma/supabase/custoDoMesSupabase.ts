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

const MESES_DO_ANO = 12;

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

function inicioDoMesSeguinte(hoje: string) {
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  return mes === MESES_DO_ANO ? `${String(ano + 1)}-01-01` : `${String(ano)}-${String(mes + 1).padStart(2, '0')}-01`;
}

function meiaNoiteEmCuiaba(dia: string) {
  return `${dia}T00:00:00-04:00`;
}

type EntregaDoMes = {
  readonly entregue_por: string;
  readonly fazenda_id: string;
  readonly documento_versao_id: string;
};

async function lerTiposDasEntregas(
  cliente: ClienteSupabase,
  entregas: ReadonlyArray<EntregaDoMes>,
): Promise<Resultado<ReadonlyMap<string, string>, Falha>> {
  if (entregas.length === 0) return sucesso(new Map());
  const versoes = await todas(
    cliente
      .from('documento_versao')
      .select('id, documento_id')
      .in(
        'id',
        entregas.map(({ documento_versao_id }) => documento_versao_id),
      ),
  );
  if (!versoes.ok) return versoes;
  const documentos = await todas(
    cliente
      .from('documento')
      .select('id, tipo')
      .in(
        'id',
        versoes.valor.map(({ documento_id }) => documento_id),
      ),
  );
  if (!documentos.ok) return documentos;
  const tipoDoDocumento = new Map(documentos.valor.map(({ id, tipo }) => [id, tipo]));
  return sucesso(
    new Map(
      versoes.valor.flatMap(({ id, documento_id }) => {
        const tipo = tipoDoDocumento.get(documento_id);
        return tipo === undefined ? [] : [[id, tipo] as const];
      }),
    ),
  );
}

async function lerEscritorioDoMes(
  cliente: ClienteSupabase,
  hoje: string,
  tempos: ReadonlyMap<string, number>,
): Promise<Resultado<LinhasDoCustoDoMes['escritorio'], Falha>> {
  const entregas = await todas<EntregaDoMes>(
    cliente
      .from('entrega')
      .select('entregue_por, fazenda_id, documento_versao_id')
      .gte('entregue_em', meiaNoiteEmCuiaba(inicioDoMes(hoje)))
      .lt('entregue_em', meiaNoiteEmCuiaba(inicioDoMesSeguinte(hoje))),
  );
  if (!entregas.ok) return entregas;
  const tipos = await lerTiposDasEntregas(cliente, entregas.valor);
  if (!tipos.ok) return tipos;
  return sucesso(
    entregas.valor.flatMap((entrega) => {
      const tipo = tipos.valor.get(entrega.documento_versao_id);
      const horas = tipo === undefined ? undefined : tempos.get(tipo);
      return horas === undefined ? [] : [{ consultor_id: entrega.entregue_por, fazenda_id: entrega.fazenda_id, horas }];
    }),
  );
}

export async function lerCustoDoMes(
  cliente: ClienteSupabase,
  hoje: string,
): Promise<Resultado<LinhasDoCustoDoMes, Falha>> {
  const tempos = await lerTemposDoPadrao(cliente);
  if (!tempos.ok) return tempos;
  const [custos, escritorio, despesas] = await Promise.all([
    cliente.rpc('custo_das_horas_por_cliente', { p_competencia: inicioDoMes(hoje) }),
    lerEscritorioDoMes(cliente, hoje, tempos.valor),
    todas(
      cliente
        .from('despesa_custo_da_maxima_por_cliente')
        .select('cliente_id, repassado, absorvido')
        .eq('competencia', inicioDoMes(hoje)),
    ),
  ]);
  if (custos.error !== null) return falha(falhaDaConsulta(custos.status));
  if (!escritorio.ok) return escritorio;
  if (!despesas.ok) return despesas;
  return sucesso({
    comPadraoDeTempo: tempos.valor.size > 0,
    custoPorCliente: custos.data,
    escritorio: escritorio.valor,
    despesas: despesas.valor.map((linha) => ({
      cliente_id: linha.cliente_id,
      repassado: linha.repassado ?? 0,
      absorvido: linha.absorvido ?? 0,
    })),
  });
}
