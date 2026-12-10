import type { DadosDaProjecaoDaTelaDeEstoque, DadosDaTela, FalhaDeConexao, Leitura, Relogio } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { falhaDaPrimeiraResposta } from './auxiliaresDoPbc.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { lerCategoriasDaVersao } from './categoriasDaVersao.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import {
  calcularInsumos,
  mesesProjetados,
  montarNecessidades,
  type LinhaDoCusto,
  type LinhaDoItem,
  type LinhaDoRebanho,
  type LinhaDoSaldo,
  type LinhaDoSuplemento,
  type MesProjetado,
} from './necessidadesDaProjecao.ts';

const PRAZO_PADRAO_DIAS = 15;

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

type Contexto = {
  readonly versao: string | null;
  readonly reais: boolean;
  readonly prazoDias: number;
  readonly categorias: ReadonlyMap<string, string>;
};

async function carregarContexto(
  cliente: ClienteSupabase,
  fazendaId: string,
  ano: number,
): Promise<Resultado<Contexto, FalhaDeConexao>> {
  const [documento, reais, insumos] = await Promise.all([
    cliente
      .from('documento')
      .select('versao_publicada_id')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'pan')
      .eq('ano', ano)
      .order('criado_em', { ascending: false })
      .limit(1)
      .maybeSingle(),
    cliente.rpc('ve_valores_em_reais', { p_fazenda_id: fazendaId }),
    cliente.from('insumo_fazenda').select('prazo_entrega_dias').eq('fazenda_id', fazendaId).eq('ativo', true),
  ]);
  const falhaDasRespostas = falhaDaPrimeiraResposta([documento, reais, insumos]);
  if (falhaDasRespostas !== undefined) return falha(falhaDasRespostas);
  const versao = documento.data?.versao_publicada_id ?? null;
  const categorias = versao === null ? { ok: true as const, valor: [] } : await lerCategoriasDaVersao(cliente, versao);
  if (!categorias.ok) return falha(falhaDaConsulta(categorias.status));
  const prazo = (insumos.data ?? []).reduce((maior, linha) => Math.max(maior, linha.prazo_entrega_dias ?? 0), 0);
  return sucesso({
    versao,
    reais: reais.data === true,
    prazoDias: prazo === 0 ? PRAZO_PADRAO_DIAS : prazo,
    categorias: new Map(categorias.valor.map((categoria) => [categoria.id, categoria.nome])),
  });
}

type LinhasDoPlano = {
  readonly itens: ReadonlyArray<LinhaDoItem>;
  readonly rebanho: ReadonlyArray<LinhaDoRebanho>;
  readonly suplementos: ReadonlyArray<LinhaDoSuplemento>;
  readonly saldos: ReadonlyArray<LinhaDoSaldo>;
  readonly custos: ReadonlyArray<LinhaDoCusto>;
};

type PedidoDasLinhas = {
  readonly fazendaId: string;
  readonly versao: string;
  readonly meses: ReadonlyArray<MesProjetado>;
  readonly modoDosReais: 'ver' | 'nao_ver';
};

async function carregarLinhas(
  cliente: ClienteSupabase,
  pedido: PedidoDasLinhas,
): Promise<Resultado<LinhasDoPlano, FalhaDeConexao>> {
  const { fazendaId, versao } = pedido;
  const numeros = pedido.meses.map((mes) => mes.numero);
  const [itens, rebanho, suplementos, saldos, custos] = await Promise.all([
    cliente
      .from('pan_item')
      .select('categoria_id, mes, g_cab_dia, suplemento_id')
      .eq('documento_versao_id', versao)
      .in('mes', numeros),
    cliente
      .from('pan_rebanho_planejado')
      .select('categoria_id, mes, cabecas')
      .eq('documento_versao_id', versao)
      .in('mes', numeros),
    cliente
      .from('pan_suplemento')
      .select('suplemento_id, peso_saco_kg, suplemento (nome)')
      .eq('documento_versao_id', versao),
    cliente.from('estoque_saldo').select('suplemento_id, sacos').eq('fazenda_id', fazendaId),
    pedido.modoDosReais === 'ver'
      ? cliente.from('pan_suplemento_custo').select('suplemento_id, custo_kg').eq('documento_versao_id', versao)
      : Promise.resolve({ data: [], error: null, status: 200 }),
  ]);
  const falhaDasRespostas = falhaDaPrimeiraResposta([itens, rebanho, suplementos, saldos, custos]);
  if (falhaDasRespostas !== undefined) return falha(falhaDasRespostas);
  return sucesso({
    itens: itens.data ?? [],
    rebanho: rebanho.data ?? [],
    suplementos: suplementos.data ?? [],
    saldos: saldos.data ?? [],
    custos: custos.data ?? [],
  });
}

function semPlano(contexto: Contexto, meses: ReadonlyArray<MesProjetado>): DadosDaProjecaoDaTelaDeEstoque {
  return {
    podeVerReais: contexto.reais ? 'sim' : 'nao',
    pan: 'sem PAN publicado',
    prazoDoFornecedorDias: contexto.prazoDias,
    meses: meses.map((mes) => mes.rotulo),
    insumos: [],
  };
}

export function criarLeitorDaProjecao({ cliente, relogio }: Dependencias) {
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDaProjecaoDaTelaDeEstoque>> => {
    const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
    const ano = Number(hojeIso.slice(0, 4));
    const meses = mesesProjetados(hojeIso);
    const contexto = await carregarContexto(cliente, fazendaId, ano);
    if (!contexto.ok) return contexto;
    if (contexto.valor.versao === null) return sucesso({ origem: 'real', conteudo: semPlano(contexto.valor, meses) });
    const linhas = await carregarLinhas(cliente, {
      fazendaId,
      versao: contexto.valor.versao,
      meses,
      modoDosReais: contexto.valor.reais ? 'ver' : 'nao_ver',
    });
    if (!linhas.ok) return linhas;
    const necessidades = montarNecessidades({ ...linhas.valor, nomesDasCategorias: contexto.valor.categorias, meses });
    return sucesso({
      origem: 'real',
      conteudo: {
        podeVerReais: contexto.valor.reais ? 'sim' : 'nao',
        pan: `PAN ${String(ano)} publicado`,
        prazoDoFornecedorDias: contexto.valor.prazoDias,
        meses: meses.map((mes) => mes.rotulo),
        insumos: calcularInsumos({ necessidades, meses, hojeIso, prazoDias: contexto.valor.prazoDias }),
      },
    });
  };
}
