import type {
  DadosDaTela,
  DadosDasFormulasDaTelaDeNutricao,
  LeitorNutricao,
  Leitura,
  Relogio,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { lerConfinamentoDaPagina } from './confinamento.ts';
import { lerDietaDaPagina } from './dieta.ts';
import { lerFechamentoDaTela } from './fechamentoDaPagina.ts';
import {
  mapearFormulas,
  type LinhaDaFormulaDaPagina,
  type LinhaDoInsumoDaFazenda,
  type LinhaDoLoteComSuplemento,
  type LinhaDoSuplementoDaPagina,
} from './formulas.ts';
import { lerUltimoPanPublicado } from './pan.ts';
import type { LinhaDaDistribuicao, LinhaDaVersaoDoFechamento, PessoaDaFazenda } from './tiposDoFechamento.ts';

export type LeitoresDaPaginaDaNutricao = Partial<LeitorNutricao>;

function comoTela<T>(conteudo: T): DadosDaTela<T> {
  return { origem: 'real', conteudo };
}

async function lerFormulasDaTela(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<DadosDaTela<DadosDasFormulasDaTelaDeNutricao>> {
  const [pan, suplementos, formulas, lotes, insumos] = await Promise.all([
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
        'suplemento_id, formula_versao (numero, vigente_desde, motivo, formula_ingrediente (inclusao, insumo_fazenda (id, nome, insumo_catalogo_id)))',
      ),
    cliente
      .from('lote')
      .select('id, codigo, nome, lote_cocho (suplemento_id)')
      .eq('fazenda_id', fazendaId)
      .eq('lote_cocho.ativo', true)
      .eq('situacao', 'ativo')
      .order('codigo'),
    cliente
      .from('insumo_fazenda')
      .select('id, nome, tipo, insumo_catalogo_id')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true)
      .order('nome'),
  ]);
  if (!pan.ok) return falha(pan.erro);
  if (suplementos.error !== null) return falha(falhaDaConsulta(suplementos.status));
  if (formulas.error !== null) return falha(falhaDaConsulta(formulas.status));
  if (lotes.error !== null) return falha(falhaDaConsulta(lotes.status));
  if (insumos.error !== null) return falha(falhaDaConsulta(insumos.status));
  return sucesso(
    comoTela(
      mapearFormulas({
        suplementos: suplementos.data satisfies ReadonlyArray<LinhaDoSuplementoDaPagina>,
        formulas: formulas.data satisfies ReadonlyArray<LinhaDaFormulaDaPagina>,
        lotes: lotes.data satisfies ReadonlyArray<LinhaDoLoteComSuplemento>,
        pan: pan.valor,
        insumos: insumos.data satisfies ReadonlyArray<LinhaDoInsumoDaFazenda>,
      }),
    ),
  );
}

export function criarLeitoresDaPaginaDaNutricao(
  cliente: ClienteSupabase,
  relogio: Relogio,
): LeitoresDaPaginaDaNutricao {
  return {
    fechamento: (fazendaId, mes) => lerFechamentoDaTela({ cliente, fazendaId, relogio, escolhido: mes }),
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
