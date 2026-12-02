import type { FalhaDaEntrega } from '@central/aplicacao';

export function mensagemDaFalha(falha: FalhaDaEntrega, versao: number): string {
  switch (falha.codigo) {
    case 'sem_permissao':
      return 'Só o consultor responsável pela fazenda entrega este documento.';
    case 'versao_nao_publicada':
      return `A versão ${String(versao)} ainda é rascunho. Publique antes de gerar o PDF.`;
    case 'versao_inexistente':
      return `Não há versão ${String(versao)} deste documento. Volte ao documento e confira a versão publicada.`;
    case 'sem_conexao':
      return 'Sem conexão. O PDF é gerado no servidor: tente de novo quando voltar a internet.';
    case 'falha_no_servidor':
      return 'Não foi possível gerar o PDF agora. Tente de novo em instantes.';
  }
}

export function formatarDia(dia: string): string {
  const [ano = '', mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}/${ano}`;
}

export function formatarInstante(instante: number): string {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(instante));
}
