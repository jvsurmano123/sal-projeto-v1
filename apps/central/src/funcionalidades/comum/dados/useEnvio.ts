import type { FalhaDoPedidoDeGestao } from '@central/aplicacao';
import type { Resultado } from '@central/dominio';
import { useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type SituacaoDoEnvio =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'gravado' }
  | { readonly tipo: 'falhou'; readonly texto: string };

const TEXTO_DA_RECUSA: Readonly<Record<string, string>> = {
  motivo_obrigatorio: 'Escreva o motivo.',
  situacao_nao_permite: 'O registro já mudou de situação. Atualize a tela.',
  km_final_menor_que_o_inicial: 'O km final não pode ser menor que o inicial.',
  visita_de_outro_consultor: 'Esta visita é de outro consultor.',
  pedido_da_propria_pessoa: 'Quem pediu não pode decidir o próprio pedido.',
  nao_muda_o_proprio_acesso: 'Você não pode mudar o seu próprio acesso.',
  fora_do_alcance_na_equipe_maxima: 'Esta pessoa está fora do seu alcance na equipe. Fale com a diretoria.',
  ultima_diretoria_ativa: 'É a última pessoa ativa da diretoria: a Central não pode ficar sem diretoria.',
  regiao_nao_combina_com_o_papel:
    'A região não combina com o papel: gestor precisa de uma região; diretoria e suporte ficam sem região.',
  pessoa_desativada: 'O seu acesso foi desativado. Fale com a diretoria.',
  registro_nao_encontrado: 'Esta pessoa não foi encontrada na equipe. Atualize a tela.',
  capataz_sem_retiro: 'O capataz precisa de pelo menos um retiro.',
  admin_sem_retiro: 'O admin da fazenda vê todos os retiros: tire os retiros marcados.',
  ultimo_admin_da_fazenda: 'É o último admin da fazenda: crie ou promova outro admin antes de mudar este.',
  contrato_sem_fazenda: 'Escolha pelo menos uma fazenda.',
  contrato_com_fim_antes_do_inicio: 'O fim precisa ser depois do início.',
  contrato_com_reajuste_fora_da_vigencia: 'O reajuste precisa valer dentro da vigência do contrato.',
  pdf_do_contrato_invalido: 'O arquivo não é um PDF. Escolha o PDF assinado.',
  pdf_do_contrato_ja_guardado:
    'Já havia um arquivo guardado nesse lugar, então nada foi trocado. Escolha o PDF de novo para enviar.',
  pdf_do_contrato_grande_demais: 'O PDF passa de 10 MB. Diminua o arquivo e tente de novo.',
  km_obrigatorio: 'Informe os quilômetros.',
  valor_obrigatorio: 'Informe um valor maior que zero.',
  despesa_no_futuro: 'A despesa não pode ser de um dia que ainda não chegou.',
  despesa_de_outra_pessoa: 'Esta despesa é de outra pessoa.',
  documento_invalido: 'Confira o CPF (11 dígitos) ou o CNPJ (14 dígitos).',
  nome_obrigatorio: 'Preencha o nome.',
  cliente_sem_fazenda: 'Adicione pelo menos uma fazenda.',
  fazenda_repetida: 'Há duas fazendas com o mesmo nome.',
  cabecas_invalidas: 'Informe as cabeças com um número inteiro maior que zero.',
  nome_repetido: 'Já existe um item ativo com esse nome neste local. Escolha outro nome.',
  registro_recusado: 'O servidor recusou: o nome ou o documento já existe, ou o item não é desta fazenda.',
  mes_enviado: 'O mês já foi enviado e está travado.',
  sem_km_padrao: 'A diretoria técnica ainda não publicou o km padrão.',
  documento_sem_acesso: 'O PDF foi gerado, mas o seu acesso não abre o arquivo. Fale com o gestor.',
  sem_despesas_no_mes: 'Nenhuma despesa aprovada neste mês para o relatório de reembolso.',
  despesa_nao_enviada: 'Esta despesa não está mais aguardando decisão. Atualize a tela.',
  anexo_invalido: 'A foto precisa ser JPEG. Tire de novo.',
  anexo_grande: 'A foto ficou acima de 2 MB. Tire de novo.',
  anexo_grande_demais: 'A foto ficou acima de 2 MB. Tire de novo.',
  anexo_de_chamado_indisponivel: 'O anexo do chamado ainda não está ligado.',
  despesa_nao_encontrada: 'Esta despesa não existe mais. Atualize a tela.',
  nada_para_enviar: 'Nenhuma despesa lançada neste mês para enviar.',
  decisao_recusada: 'O servidor recusou a decisão: confira se a despesa continua enviada.',
  sem_despesa_aprovada: 'Nenhuma despesa aprovada neste mês para o relatório de reembolso.',
  dados_de_exemplo: 'Dados de exemplo: nada foi gravado.',
  chamado_ja_respondido: 'Este chamado já foi respondido. Atualize a fila.',
  chamado_nao_encontrado: 'Este chamado não existe mais. Atualize a fila.',
};

export function textoDaFalha(falha: FalhaDoPedidoDeGestao): string {
  switch (falha.codigo) {
    case 'sem_conexao':
      return 'Sem sinal: nada foi gravado. Tente de novo quando conectar.';
    case 'falha_no_servidor':
      return 'O servidor não respondeu: nada foi gravado. Tente de novo.';
    case 'sem_permissao':
      return 'O seu papel não permite esta ação.';
    case 'registro_desatualizado':
      return 'Outra pessoa mudou este registro. Atualize a tela e tente de novo.';
    case 'recusado':
      return TEXTO_DA_RECUSA[falha.motivo] ?? 'O servidor recusou: confira os campos.';
  }
}

type Alvo<C> = { readonly id: string; readonly comando: C };
type Canal<C> = (pedido: Alvo<C> & { readonly chave: string }) => Promise<Resultado<unknown, FalhaDoPedidoDeGestao>>;

export function useEnvio(aoGravar: () => void) {
  const { gestao } = useCasosDeUso();
  const [situacao, setSituacao] = useState<SituacaoDoEnvio>({ tipo: 'parado' });
  const chaves = useRef(new Map<string, string>());

  const enviar = <C>(canal: Canal<C>, alvo: Alvo<C>) => {
    const conteudo = JSON.stringify(alvo);
    const chave = chaves.current.get(conteudo) ?? gestao.novoId();
    chaves.current.set(conteudo, chave);
    setSituacao({ tipo: 'enviando' });
    void canal({ ...alvo, chave }).then((resultado) => {
      if (!resultado.ok) {
        setSituacao({ tipo: 'falhou', texto: textoDaFalha(resultado.erro) });
        return;
      }
      chaves.current.delete(conteudo);
      setSituacao({ tipo: 'gravado' });
      aoGravar();
    });
  };
  return { situacao, enviar };
}
