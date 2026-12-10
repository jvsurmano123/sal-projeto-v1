export type AcaoDoLink = 'gerar' | 'renovar' | 'revogar';

const VERBO: Readonly<Record<AcaoDoLink, string>> = {
  gerar: 'gerado',
  renovar: 'renovado',
  revogar: 'revogado',
};

export function textoDaFalhaDoLink(falha: { readonly codigo: string }, acao: AcaoDoLink): string {
  switch (falha.codigo) {
    case 'sem_permissao':
      return 'O seu papel não mexe no link desta entrega.';
    case 'sem_conexao':
      return `Sem sinal: o link não foi ${VERBO[acao]}. Tente de novo quando conectar.`;
    case 'exemplo':
      return `Exemplo: nada foi gravado. O link não foi ${VERBO[acao]}.`;
    case 'indisponivel':
      return `O link seguro não está ligado neste ambiente: o link não foi ${VERBO[acao]}.`;
    default:
      return `O servidor não respondeu: o link não foi ${VERBO[acao]}. Tente de novo.`;
  }
}

const FORMATO_DO_DIA = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'America/Cuiaba',
});

export function diaEMes(instante: string): string {
  return FORMATO_DO_DIA.format(new Date(instante));
}
