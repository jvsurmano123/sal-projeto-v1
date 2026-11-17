/**
 * Texto de "há quanto tempo" para os dados locais ("Dados de 3 dias atrás").
 */
import { formatDistanceStrict } from 'date-fns';
import { ptBR } from 'date-fns/locale';

/** Até aqui os dados contam como "atualizados agora". */
const LIMITE_AGORA_MS = 60_000;

/** Depois disso a tela destaca que os dados estão velhos. */
export const IDADE_DADOS_VELHOS_MS = 24 * 60 * 60 * 1000;

/** "agora", "5 minutos", "3 horas", "2 dias"... */
export function descreverIdade(desdeMs: number, agoraMs: number = Date.now()): string {
  if (agoraMs - desdeMs < LIMITE_AGORA_MS) return 'agora';
  return formatDistanceStrict(desdeMs, agoraMs, { locale: ptBR });
}

/** "Dados atualizados agora" ou "Dados de 3 dias atrás". */
export function textoIdadeDados(desdeMs: number, agoraMs: number = Date.now()): string {
  const idade = descreverIdade(desdeMs, agoraMs);
  return idade === 'agora' ? 'Dados atualizados agora' : `Dados de ${idade} atrás`;
}
