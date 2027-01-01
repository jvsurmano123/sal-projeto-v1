import { useState } from 'react';
import { salvarFormula, type PedidoDeSalvarFormula } from '../../../plataforma/leitura/formulaDaFazenda';

const MENSAGENS: Readonly<Record<string, string>> = {
  sem_permissao: 'Seu perfil não altera as fórmulas desta fazenda.',
  sem_vinculo_com_a_fazenda: 'Sua conta não tem vínculo com esta fazenda.',
  sem_conexao: 'Sem conexão com a Central. Tente de novo quando o sinal voltar.',
  falha_no_servidor: 'A Central não respondeu. Tente de novo.',
  versao_fora_de_ordem: 'Alguém salvou esta fórmula antes de você. Recarregue e confira a versão.',
  nome_do_suplemento_vazio: 'Dê um nome ao suplemento.',
  tipo_de_suplemento_invalido: 'Escolha o tipo do suplemento.',
  consumo_de_referencia_invalido: 'Informe o consumo de referência entre 1 e 5.000 g/cab/dia.',
  formula_sem_ingredientes: 'A fórmula precisa de pelo menos um ingrediente do estoque.',
  inclusao_fora_da_faixa: 'Cada ingrediente precisa ficar entre 0 e 1.000 kg/t.',
  inclusao_da_formula_nao_soma_um: 'A fórmula precisa somar 1.000 kg/t.',
  insumo_repetido: 'Cada ingrediente aparece uma vez só na fórmula.',
  insumo_desconhecido: 'Um dos ingredientes não está mais no estoque da fazenda.',
  insumo_fora_da_formula: 'A fórmula só aceita insumo do tipo núcleo, ingrediente ou dieta.',
  suplemento_usado_em_pan_publicado: 'Um PAN publicado usa este suplemento, então ele não pode ser excluído.',
  suplemento_nao_encontrado: 'Este suplemento não está mais nesta fazenda.',
  sem_lotes: 'Escolha pelo menos um lote que usa a fórmula.',
};

type PedidoDeCriar = Omit<Extract<PedidoDeSalvarFormula, { readonly acao: 'criar' }>, 'acao'>;
type PedidoDeVersao = Omit<Extract<PedidoDeSalvarFormula, { readonly acao: 'versao' }>, 'acao'>;
type PedidoDeLotes = Omit<Extract<PedidoDeSalvarFormula, { readonly acao: 'lotes' }>, 'acao'>;
type PedidoDeExcluir = Omit<Extract<PedidoDeSalvarFormula, { readonly acao: 'excluir' }>, 'acao'>;
type PedidoDeSugestao = Omit<Extract<PedidoDeSalvarFormula, { readonly acao: 'sugestao' }>, 'acao'>;

export type { PedidoDeCriar, PedidoDeExcluir, PedidoDeLotes, PedidoDeSugestao, PedidoDeVersao };

export function useFormulaDaFazenda(aoAtualizar: () => void) {
  const [gravando, setGravando] = useState<'sim' | 'nao'>('nao');
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(pedido: PedidoDeSalvarFormula) {
    setErro(null);
    setGravando('sim');
    const resultado = await salvarFormula(pedido);
    setGravando('nao');
    if (!resultado.ok) {
      setErro(MENSAGENS[resultado.erro.codigo] ?? 'A fórmula não foi gravada. Tente de novo.');
      return false;
    }
    aoAtualizar();
    return true;
  }

  return {
    gravando,
    erro,
    criar: (pedido: PedidoDeCriar) => enviar({ acao: 'criar', ...pedido }),
    salvarVersao: (pedido: PedidoDeVersao) => enviar({ acao: 'versao', ...pedido }),
    escolherLotes: (pedido: PedidoDeLotes) => enviar({ acao: 'lotes', ...pedido }),
    excluir: (pedido: PedidoDeExcluir) => enviar({ acao: 'excluir', ...pedido }),
    decidirSugestao: (pedido: PedidoDeSugestao) => enviar({ acao: 'sugestao', ...pedido }),
  };
}
