/**
 * Mensagens dos fluxos que salvam pela outbox (abastecimento, transferência…).
 * Ficam aqui para que todas as telas digam a mesma coisa.
 */
import { ErroOutboxCheia, ErroSemEspaco } from './erros';

/** Toast de sucesso depois de `enfileirar`. */
export function mensagemAoSalvar(online: boolean): string {
  return online ? 'Salvo' : 'Salvo. Será enviado assim que houver internet.';
}

/** O lançamento NÃO foi salvo porque a outbox está cheia ou o aparelho sem espaço. */
export function isErroAoGuardar(err: unknown): err is ErroOutboxCheia | ErroSemEspaco {
  return (
    err instanceof ErroOutboxCheia ||
    err instanceof ErroSemEspaco ||
    (err instanceof Error && (err.name === 'ErroOutboxCheia' || err.name === 'ErroSemEspaco'))
  );
}

/**
 * Mensagem para quando `enfileirar` rejeita. Outbox cheia e falta de espaço já
 * trazem o texto certo (o usuário precisa saber que NÃO foi salvo e o que fazer).
 */
export function mensagemDeErroAoSalvar(err: unknown): string {
  if (isErroAoGuardar(err)) return err.message;
  return 'Erro ao salvar no aparelho. Nada foi salvo; tente novamente.';
}
