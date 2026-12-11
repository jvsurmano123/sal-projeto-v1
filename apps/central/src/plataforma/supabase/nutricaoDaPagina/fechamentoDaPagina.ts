import type {
  DadosDaTela,
  DadosDoFechamentoDaTelaDeNutricao,
  FalhaDeConexao,
  Leitura,
  Relogio,
} from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { diaDeHoje } from '../leitorDaRegiaoSupabase.ts';
import { lerPesoDoSacoKg } from '../configuracaoDaFazenda.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { fimDoMes, inicioDoMes } from './datas.ts';
import { mapearFechamento } from './fechamento.ts';
import type { EntradaDoFechamento, LinhaDaVersaoDoFechamento } from './tiposDoFechamento.ts';
import type { LinhaDaFormulaDaPagina } from './formulas.ts';
import { diaDoTexto, lerPanVigenteNoDia, type PanPublicado } from './pan.ts';
import { lerRegistro } from '../cliente-rebanho/payloadDoEvento.ts';

export type MesDoFechamento = { readonly ano: number; readonly mes: number };

const MESES_DO_ANO = 12;

function comoTela<T>(conteudo: T): DadosDaTela<T> {
  return { origem: 'real', conteudo };
}

function mesCorrente(hoje: string): MesDoFechamento {
  return { ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) };
}

function deslocarMes({ ano, mes }: MesDoFechamento, passo: number): MesDoFechamento {
  const indice = ano * MESES_DO_ANO + (mes - 1) + passo;
  return { ano: Math.floor(indice / MESES_DO_ANO), mes: (indice % MESES_DO_ANO) + 1 };
}

function fitaDeMeses(escolhido: MesDoFechamento): ReadonlyArray<MesDoFechamento> {
  return [deslocarMes(escolhido, -1), escolhido, deslocarMes(escolhido, 1)];
}

function mesDaEntrada(entrada: unknown): number | null {
  const registro = lerRegistro(entrada);
  const mes = registro?.['mes'];
  return typeof mes === 'number' ? mes : null;
}

function chaveDoMes({ ano, mes }: MesDoFechamento): string {
  return `${String(ano)}-${String(mes).padStart(2, '0')}`;
}

async function lerMesesFechados(
  cliente: ClienteSupabase,
  fazendaId: string,
  meses: ReadonlyArray<MesDoFechamento>,
): Promise<ReadonlyArray<MesDoFechamento>> {
  const anos = [...new Set(meses.map(({ ano }) => ano))];
  const documentos = await cliente
    .from('documento')
    .select('id, ano')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'fechamento_consumo')
    .in('ano', anos);
  if (documentos.error !== null || documentos.data.length === 0) return [];
  const versoes = await cliente
    .from('documento_versao')
    .select('documento_id, estado, entrada')
    .in(
      'documento_id',
      documentos.data.map((documento) => documento.id),
    )
    .eq('estado', 'publicada');
  if (versoes.error !== null) return [];
  const anoDoDocumento = new Map(documentos.data.map((documento) => [documento.id, documento.ano]));
  const fechados = new Set<string>();
  for (const versao of versoes.data) {
    const ano = anoDoDocumento.get(versao.documento_id);
    const mes = mesDaEntrada(versao.entrada);
    if (ano !== null && ano !== undefined && mes !== null) fechados.add(chaveDoMes({ ano, mes }));
  }
  return meses.filter((mes) => fechados.has(chaveDoMes(mes)));
}

async function lerVersoesDoFechamento(
  cliente: ClienteSupabase,
  fazendaId: string,
  ano: number,
): Promise<ReadonlyArray<LinhaDaVersaoDoFechamento>> {
  const documento = await cliente
    .from('documento')
    .select('id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'fechamento_consumo')
    .eq('ano', ano)
    .maybeSingle();
  if (documento.error !== null || documento.data === null) return [];
  const versoes = await cliente
    .from('documento_versao')
    .select('numero, estado, vigente_desde, publicado_em, criado_em')
    .eq('documento_id', documento.data.id);
  return versoes.error === null ? versoes.data : [];
}

type PedidoDoFechamento = {
  readonly cliente: ClienteSupabase;
  readonly fazendaId: string;
  readonly relogio: Relogio;
  readonly escolhido: MesDoFechamento | undefined;
};

type ConsultaDoFechamento = {
  readonly cliente: ClienteSupabase;
  readonly fazendaId: string;
  readonly hoje: string;
  readonly mesEscolhido: MesDoFechamento;
  readonly mesesDaFita: ReadonlyArray<MesDoFechamento>;
};

function custosDoFechamento(
  pan: PanPublicado | null,
  formulas: ReadonlyArray<LinhaDaFormulaDaPagina>,
): EntradaDoFechamento['custos'] {
  return formulas.flatMap((formula) => {
    const custo = pan?.versao.suplementos.find(({ suplemento }) => suplemento === formula.suplemento_id)?.custoPorKg;
    return typeof custo === 'number'
      ? [{ suplementoId: formula.suplemento_id, porKgPago: null, porKgDaTabela: custo }]
      : [];
  });
}

async function consultarFechamento(
  pedido: ConsultaDoFechamento,
): Promise<Resultado<EntradaDoFechamento, FalhaDeConexao>> {
  const { cliente, fazendaId, mesEscolhido, mesesDaFita } = pedido;
  const { ano, mes } = mesEscolhido;
  const diaDoPan = diaDoTexto(fimDoMes(ano, mes));
  const [pan, lotes, eventos, pessoas, versoes, formulas, suplementos, pesoDoSacoPadrao, mesesFechados] =
    await Promise.all([
      diaDoPan === null
        ? Promise.resolve(sucesso(null))
        : lerPanVigenteNoDia({ cliente, fazendaId, ano, dia: diaDoPan }),
      cliente
        .from('lote')
        .select(
          'id, codigo, nome, lote_composicao (cabecas, categoria_id, categoria_animal (id, codigo, nome)), lote_cocho (cocho_id, suplemento_id, categorias_atendidas)',
        )
        .eq('fazenda_id', fazendaId)
        .eq('lote_cocho.ativo', true)
        .eq('situacao', 'ativo'),
      cliente
        .from('distribuicao_valendo')
        .select('id, dia_fato, registrado_em, sincronizado_em, situacao, payload')
        .eq('fazenda_id', fazendaId)
        .eq('tipo', 'distribuicao')
        .gte('dia_fato', inicioDoMes(ano, mes))
        .lte('dia_fato', fimDoMes(ano, mes)),
      cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId }),
      lerVersoesDoFechamento(cliente, fazendaId, ano),
      cliente
        .from('formula')
        .select(
          'suplemento_id, formula_versao (numero, vigente_desde, motivo, formula_ingrediente (inclusao, insumo_fazenda (id, nome, insumo_catalogo_id)))',
        ),
      cliente.from('suplemento').select('id, nome, consumo_referencia_g, tipo').eq('fazenda_id', fazendaId),
      lerPesoDoSacoKg(cliente, fazendaId),
      lerMesesFechados(cliente, fazendaId, mesesDaFita),
    ]);
  if (!pan.ok) return pan;
  if (lotes.error !== null) return falha(falhaDaConsulta(lotes.status));
  if (eventos.error !== null) return falha(falhaDaConsulta(eventos.status));
  if (pessoas.error !== null) return falha(falhaDaConsulta(pessoas.status));
  if (formulas.error !== null) return falha(falhaDaConsulta(formulas.status));
  if (suplementos.error !== null) return falha(falhaDaConsulta(suplementos.status));
  return sucesso({
    pan: pan.valor,
    lotes: lotes.data,
    eventos: eventos.data,
    pessoas: pessoas.data,
    versoes,
    formulas: formulas.data,
    custos: custosDoFechamento(pan.valor, formulas.data),
    nomesDeSuplemento: new Map(suplementos.data.map((suplemento) => [suplemento.id, suplemento.nome])),
    hoje: pedido.hoje,
    pesoDoSacoPadrao,
    mesEscolhido,
    mesesDaFita,
    mesesFechados,
  });
}

export async function lerFechamentoDaTela(
  pedido: PedidoDoFechamento,
): Leitura<DadosDaTela<DadosDoFechamentoDaTelaDeNutricao>> {
  const hoje = diaDeHoje(pedido.relogio);
  const mesEscolhido = pedido.escolhido ?? mesCorrente(hoje);
  const entrada = await consultarFechamento({
    cliente: pedido.cliente,
    fazendaId: pedido.fazendaId,
    hoje,
    mesEscolhido,
    mesesDaFita: fitaDeMeses(mesEscolhido),
  });
  if (!entrada.ok) return entrada;
  return sucesso(comoTela(mapearFechamento(entrada.valor)));
}
