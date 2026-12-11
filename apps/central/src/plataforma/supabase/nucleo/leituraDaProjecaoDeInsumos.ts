import type { FalhaDeConexao, PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { lerRebanhoProjetado, type RebanhoProjetado } from '../cliente-rebanho/projecao.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { falhaDaPrimeiraResposta } from './auxiliaresDoPbc.ts';
import { lerCategoriasDaVersao } from './categoriasDaVersao.ts';
import { precosPublicados } from './leitorDaTabelaDePrecos.ts';
import type {
  CategoriaLida,
  LinhaDoInsumo,
  LinhaDoSaldo,
  LinhaDoSanitario,
  LinhaDoTrato,
  LinhasDasFormulas,
  LinhasDaProjecaoDeInsumos,
  LinhasDoPan,
} from './linhasDaProjecaoDeInsumos.ts';

type Lido<T> = Promise<Resultado<T, FalhaDeConexao>>;

const FIM_DO_ANO_NO_DIA = 4;

type PanLido = { readonly pan: LinhasDoPan; readonly categorias: ReadonlyArray<CategoriaLida> };

type FontesLidas = {
  readonly dieta: unknown;
  readonly tratos: ReadonlyArray<LinhaDoTrato>;
  readonly sanitario: ReadonlyArray<LinhaDoSanitario & { readonly documento_versao_id: string }>;
  readonly categorias: ReadonlyArray<CategoriaLida>;
};

type EstoqueLido = {
  readonly reais: 'sim' | 'nao';
  readonly insumos: ReadonlyArray<LinhaDoInsumo>;
  readonly saldos: ReadonlyArray<LinhaDoSaldo>;
};

const SEM_PAN: PanLido = {
  pan: { publicado: 'nao', itens: [], rebanhoPlanejado: [], suplementos: [] },
  categorias: [],
};

async function lerVersaoDoPan(cliente: ClienteSupabase, fazendaId: string, ano: number): Lido<string | null> {
  const documento = await cliente
    .from('documento')
    .select('versao_publicada_id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'pan')
    .eq('ano', ano)
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
  return sucesso(documento.data?.versao_publicada_id ?? null);
}

async function lerPan(cliente: ClienteSupabase, versao: string): Lido<PanLido> {
  const [itens, rebanho, suplementos, categorias] = await Promise.all([
    cliente.from('pan_item').select('categoria_id, mes, g_cab_dia, suplemento_id').eq('documento_versao_id', versao),
    cliente.from('pan_rebanho_planejado').select('categoria_id, mes, cabecas').eq('documento_versao_id', versao),
    cliente
      .from('pan_suplemento')
      .select('suplemento_id, peso_saco_kg, suplemento (nome)')
      .eq('documento_versao_id', versao),
    lerCategoriasDaVersao(cliente, versao),
  ]);
  const falhou = falhaDaPrimeiraResposta([itens, rebanho, suplementos]);
  if (falhou !== undefined) return falha(falhou);
  if (!categorias.ok) return falha(falhaDaConsulta(categorias.status));
  const pan: LinhasDoPan = {
    publicado: 'sim',
    itens: itens.data ?? [],
    rebanhoPlanejado: rebanho.data ?? [],
    suplementos: suplementos.data ?? [],
  };
  return sucesso({ pan, categorias: categorias.valor });
}

async function lerFormulas(cliente: ClienteSupabase, fazendaId: string): Lido<LinhasDasFormulas> {
  const [formulas, versoes, ingredientes] = await Promise.all([
    cliente.from('formula').select('id, suplemento_id').eq('fazenda_id', fazendaId),
    cliente.from('formula_versao').select('id, formula_id, numero, vigente_desde').eq('fazenda_id', fazendaId),
    cliente
      .from('formula_ingrediente')
      .select('formula_versao_id, insumo_fazenda_id, inclusao')
      .eq('fazenda_id', fazendaId),
  ]);
  const falhou = falhaDaPrimeiraResposta([formulas, versoes, ingredientes]);
  if (falhou !== undefined) return falha(falhou);
  return sucesso({
    formulas: formulas.data ?? [],
    versoes: versoes.data ?? [],
    ingredientes: ingredientes.data ?? [],
  });
}

async function lerFontes(cliente: ClienteSupabase, fazendaId: string, ano: number): Lido<FontesLidas> {
  const [dieta, tratos, sanitario, categorias] = await Promise.all([
    cliente.from('dieta_planejada').select('conteudo').eq('fazenda_id', fazendaId).maybeSingle(),
    cliente
      .from('trato_operacao_vigente')
      .select('insumo_id, dose_kg_ha, area_ha, mes')
      .eq('fazenda_id', fazendaId)
      .eq('ano', ano),
    cliente
      .from('calendario_sanitario_item_vigente')
      .select('categoria_id, mes, produto_id, dose, unidade_dose, documento_versao_id')
      .eq('fazenda_id', fazendaId)
      .eq('ano', ano),
    cliente.from('categoria_animal_vigente').select('id, codigo, nome'),
  ]);
  const falhou = falhaDaPrimeiraResposta([dieta, tratos, sanitario, categorias]);
  if (falhou !== undefined) return falha(falhou);
  return sucesso({
    dieta: dieta.data?.conteudo,
    tratos: tratos.data ?? [],
    sanitario: sanitario.data ?? [],
    categorias: categorias.data ?? [],
  });
}

async function lerCategoriasDoSanitario(cliente: ClienteSupabase, fontes: FontesLidas): Lido<CategoriaLida[]> {
  const versoes = [...new Set(fontes.sanitario.map((linha) => linha.documento_versao_id))];
  const lidas = await Promise.all(versoes.map((versao) => lerCategoriasDaVersao(cliente, versao)));
  const categorias: CategoriaLida[] = [];
  for (const lida of lidas) {
    if (!lida.ok) return falha(falhaDaConsulta(lida.status));
    categorias.push(...lida.valor);
  }
  return sucesso(categorias);
}

async function lerEstoque(cliente: ClienteSupabase, fazendaId: string): Lido<EstoqueLido> {
  const [reais, insumos, saldos] = await Promise.all([
    cliente.rpc('ve_valores_em_reais', { p_fazenda_id: fazendaId }),
    cliente
      .from('insumo_fazenda')
      .select('id, nome, estoque_seguranca_kg, prazo_entrega_dias')
      .eq('fazenda_id', fazendaId),
    cliente.from('estoque_saldo').select('insumo_fazenda_id, suplemento_id, quilos, sacos').eq('fazenda_id', fazendaId),
  ]);
  const falhou = falhaDaPrimeiraResposta([reais, insumos, saldos]);
  if (falhou !== undefined) return falha(falhou);
  const estoque: EstoqueLido = {
    reais: reais.data === true ? 'sim' : 'nao',
    insumos: insumos.data ?? [],
    saldos: saldos.data ?? [],
  };
  return sucesso(estoque);
}

function lerPrecos(
  cliente: ClienteSupabase,
  fazendaId: string,
  reais: 'sim' | 'nao',
): Lido<ReadonlyArray<PrecoDoClienteDaTelaDeEstoque>> {
  return reais === 'sim' ? precosPublicados(cliente, fazendaId) : Promise.resolve(sucesso([]));
}

async function lerPanDaFazenda(cliente: ClienteSupabase, fazendaId: string, ano: number): Lido<PanLido> {
  const versao = await lerVersaoDoPan(cliente, fazendaId, ano);
  if (!versao.ok) return versao;
  return versao.valor === null ? sucesso(SEM_PAN) : lerPan(cliente, versao.valor);
}

type Base = {
  readonly pan: PanLido;
  readonly rebanho: RebanhoProjetado;
  readonly formulas: LinhasDasFormulas;
  readonly fontes: FontesLidas;
  readonly estoque: EstoqueLido;
};

async function lerBase(cliente: ClienteSupabase, fazendaId: string, hoje: string): Lido<Base> {
  const ano = Number(hoje.slice(0, FIM_DO_ANO_NO_DIA));
  const [pan, rebanho, formulas, fontes, estoque] = await Promise.all([
    lerPanDaFazenda(cliente, fazendaId, ano),
    lerRebanhoProjetado(cliente, fazendaId, hoje),
    lerFormulas(cliente, fazendaId),
    lerFontes(cliente, fazendaId, ano),
    lerEstoque(cliente, fazendaId),
  ]);
  if (!pan.ok) return pan;
  if (!rebanho.ok) return rebanho;
  if (!formulas.ok) return formulas;
  if (!fontes.ok) return fontes;
  if (!estoque.ok) return estoque;
  return sucesso({
    pan: pan.valor,
    rebanho: rebanho.valor,
    formulas: formulas.valor,
    fontes: fontes.valor,
    estoque: estoque.valor,
  });
}

type Complementos = {
  readonly doSanitario: ReadonlyArray<CategoriaLida>;
  readonly precos: LinhasDaProjecaoDeInsumos['precos'];
};

function montarLinhas(base: Base, hoje: string, complementos: Complementos): LinhasDaProjecaoDeInsumos {
  return {
    hoje,
    ...base.estoque,
    pan: base.pan.pan,
    rebanhoProjetado: base.rebanho,
    categorias: [...base.fontes.categorias, ...base.pan.categorias, ...complementos.doSanitario],
    formulas: base.formulas,
    dieta: base.fontes.dieta,
    tratos: base.fontes.tratos,
    sanitario: base.fontes.sanitario,
    precos: complementos.precos,
  };
}

export async function lerLinhasDaProjecaoDeInsumos(
  cliente: ClienteSupabase,
  fazendaId: string,
  hoje: string,
): Lido<LinhasDaProjecaoDeInsumos> {
  const base = await lerBase(cliente, fazendaId, hoje);
  if (!base.ok) return base;
  const [doSanitario, precos] = await Promise.all([
    lerCategoriasDoSanitario(cliente, base.valor.fontes),
    lerPrecos(cliente, fazendaId, base.valor.estoque.reais),
  ]);
  if (!doSanitario.ok) return doSanitario;
  if (!precos.ok) return precos;
  const complementos: Complementos = { doSanitario: doSanitario.valor, precos: precos.valor };
  return sucesso(montarLinhas(base.valor, hoje, complementos));
}
