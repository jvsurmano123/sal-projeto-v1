import type { CampoDosDadosTecnicos } from '@central/dominio';
import type { FalhaDoChamado } from './portas.ts';

export const TEXTO_DO_CONSULTOR_PRIMEIRO =
  'Se é dúvida sobre o manejo ou um número da fazenda, fale primeiro com o seu consultor.';

export const TEXTO_SEM_INTERNET = 'Sem internet: tente de novo quando conectar.';

export const TEXTO_DO_SUCESSO = 'Chamado enviado. A resposta chega aqui no app.';

export const TEXTO_DO_SUPORTE_VE_A_CAPTURA = 'O suporte da Máxima vai ver a captura da sua tela.';

export const TEXTO_DO_CONSENTIMENTO =
  'A captura pode mostrar dados da fazenda e valores em R$. Ao enviar, você concorda em mandar a captura e os dados técnicos para o suporte.';

export const ROTULO_DO_DADO_TECNICO: Readonly<Record<CampoDosDadosTecnicos, string>> = {
  versao: 'Versão do app',
  aparelho: 'Aparelho',
  tela: 'Tela',
  conexao: 'Conexão',
  ultimoErro: 'Último erro',
};

const TEXTO_DA_RECUSA: Readonly<Record<string, string>> = {
  descricao_obrigatoria: 'Descreva o problema.',
  pedido_invalido: 'Confira a descrição: ela passou do tamanho permitido.',
  anexo_grande: 'A captura ficou acima de 2 MB. Remova a captura e envie de novo.',
  anexo_grande_demais: 'A captura ficou acima de 2 MB. Remova a captura e envie de novo.',
  anexo_invalido: 'A captura não é uma imagem válida. Remova a captura e envie de novo.',
};

export function textoDaFalhaDoChamado(falha: FalhaDoChamado): string {
  switch (falha.codigo) {
    case 'sem_conexao':
      return TEXTO_SEM_INTERNET;
    case 'falha_no_servidor':
      return 'O servidor não respondeu: o chamado não foi enviado. Tente de novo.';
    case 'sem_permissao':
      return 'Entre na Central de novo para enviar o chamado.';
    case 'indisponivel':
      return 'O envio de chamados ainda não está ligado neste ambiente.';
    case 'recusado':
      return TEXTO_DA_RECUSA[falha.motivo] ?? 'O servidor recusou o chamado. Confira a descrição e tente de novo.';
  }
}
