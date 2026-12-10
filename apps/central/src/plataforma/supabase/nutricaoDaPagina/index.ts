import type {
  DadosDaTela,
  DadosDasFormulasDaTelaDeNutricao,
  DadosDoFechamentoDaTelaDeNutricao,
  FalhaDeConexao,
  LeitorNutricao,
  Leitura,
  Relogio,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { Resultado } from '@central/dominio';
import { diaDeHoje } from '../leitorDaRegiaoSupabase.ts';
import { lerPesoDoSacoKg } from '../configuracaoDaFazenda.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { fimDoMes, inicioDoMes } from './datas.ts';
import { mapearFechamento } from './fechamento.ts';
import type {
  EntradaDoFechamento,
  LinhaDaDistribuicao,
  LinhaDaVersaoDoFechamento,
  PessoaDaFazenda,
} from './tiposDoFechamento.ts';
import {
  mapearFormulas,
  type LinhaDaFormulaDaPagina,
  type LinhaDoLoteComSuplemento,
  type LinhaDoSuplementoDaPagina,
} from './formulas.ts';
import { lerPanPublicadoDoAno, lerUltimoPanPublicado } from './pan.ts';
import { lerDietaDaPagina } from './dieta.ts';
import { lerConfinamentoDaPagina } from './confinamento.ts';

export type LeitoresDaPaginaDaNutricao = Partial<LeitorNutricao>;

function comoTela<T>(conteudo: T): DadosDaTela<T> {
  return { origem: 'real', conteudo };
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

async function carregarFechamento(
  cliente: ClienteSupabase,
  fazendaId: string,
  relogio: Relogio,
): Promise<Resultado<EntradaDoFechamento, FalhaDeConexao>> {
  const hoje = diaDeHoje(relogio);
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  const [pan, lotes, eventos, pessoas, versoes, formulas, suplementos, pesoDoSacoPadrao] = await Promise.all([
    lerPanPublicadoDoAno(cliente, fazendaId, ano),
    cliente
      .from('lote')
      .select(
        'id, codigo, nome, lote_composicao (cabecas, categoria_id, categoria_animal (id, codigo, nome)), lote_cocho (cocho_id, suplemento_id, categorias_atendidas)',
      )
      .eq('fazenda_id', fazendaId)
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
        'suplemento_id, formula_versao (numero, vigente_desde, motivo, formula_ingrediente (inclusao, insumo_fazenda (nome, insumo_catalogo_id)))',
      ),
    cliente.from('suplemento').select('id, nome, consumo_referencia_g, tipo').eq('fazenda_id', fazendaId),
    lerPesoDoSacoKg(cliente, fazendaId),
  ]);
  if (!pan.ok) return pan;
  if (lotes.error !== null) return falha(falhaDaConsulta(lotes.status));
  if (eventos.error !== null) return falha(falhaDaConsulta(eventos.status));
  if (pessoas.error !== null) return falha(falhaDaConsulta(pessoas.status));
  if (formulas.error !== null) return falha(falhaDaConsulta(formulas.status));
  if (suplementos.error !== null) return falha(falhaDaConsulta(suplementos.status));
  const tipos = new Map(
    suplementos.data.flatMap((suplemento) =>
      suplemento.tipo === null ? [] : [[suplemento.id, suplemento.tipo] as const],
    ),
  );
  const nomesDeSuplemento = new Map(suplementos.data.map((suplemento) => [suplemento.id, suplemento.nome]));
  return sucesso({
    pan: pan.valor,
    lotes: lotes.data,
    eventos: eventos.data,
    pessoas: pessoas.data,
    versoes,
    formulas: formulas.data,
    tiposDeSuplemento: tipos,
    nomesDeSuplemento,
    hoje,
    pesoDoSacoPadrao,
  });
}

async function lerFechamentoDaTela(
  cliente: ClienteSupabase,
  fazendaId: string,
  relogio: Relogio,
): Leitura<DadosDaTela<DadosDoFechamentoDaTelaDeNutricao>> {
  const entrada = await carregarFechamento(cliente, fazendaId, relogio);
  if (!entrada.ok) return entrada;
  return sucesso(comoTela(mapearFechamento(entrada.valor)));
}

async function lerFormulasDaTela(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<DadosDaTela<DadosDasFormulasDaTelaDeNutricao>> {
  const [pan, suplementos, formulas, lotes] = await Promise.all([
    lerUltimoPanPublicado(cliente, fazendaId),
    cliente
      .from('suplemento')
      .select('id, nome, consumo_referencia_g')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true)
      .order('nome'),
    cliente
      .from('formula')
      .select(
        'suplemento_id, formula_versao (numero, vigente_desde, motivo, formula_ingrediente (inclusao, insumo_fazenda (nome, insumo_catalogo_id)))',
      ),
    cliente
      .from('lote')
      .select('codigo, nome, lote_cocho (suplemento_id)')
      .eq('fazenda_id', fazendaId)
      .eq('situacao', 'ativo')
      .order('codigo'),
  ]);
  if (!pan.ok) return falha(pan.erro);
  if (suplementos.error !== null) return falha(falhaDaConsulta(suplementos.status));
  if (formulas.error !== null) return falha(falhaDaConsulta(formulas.status));
  if (lotes.error !== null) return falha(falhaDaConsulta(lotes.status));
  return sucesso(
    comoTela(
      mapearFormulas({
        suplementos: suplementos.data satisfies ReadonlyArray<LinhaDoSuplementoDaPagina>,
        formulas: formulas.data satisfies ReadonlyArray<LinhaDaFormulaDaPagina>,
        lotes: lotes.data satisfies ReadonlyArray<LinhaDoLoteComSuplemento>,
        pan: pan.valor,
      }),
    ),
  );
}

export function criarLeitoresDaPaginaDaNutricao(
  cliente: ClienteSupabase,
  relogio: Relogio,
): LeitoresDaPaginaDaNutricao {
  return {
    fechamento: (fazendaId) => lerFechamentoDaTela(cliente, fazendaId, relogio),
    formulas: (fazendaId) => lerFormulasDaTela(cliente, fazendaId),
    dietaPlanejada: async (fazendaId) => {
      const dieta = await lerDietaDaPagina(cliente, fazendaId);
      return dieta.ok ? sucesso(comoTela(dieta.valor)) : dieta;
    },
    confinamento: async (fazendaId) => {
      const confinamento = await lerConfinamentoDaPagina(cliente, fazendaId, relogio);
      return confinamento.ok ? sucesso(comoTela(confinamento.valor)) : confinamento;
    },
  };
}

export type { LinhaDaDistribuicao, LinhaDaVersaoDoFechamento, PessoaDaFazenda };
