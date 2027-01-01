import type { LancamentoDoCampo, PacoteDoCampo } from '@central/dominio';
import { marcarSuspeitasDoLancamento } from '../../sugestoes/marcarSuspeitas.ts';
import type { MarcadorDeSuspeitas } from '../../sugestoes/portas.ts';
import type { ResultadoDeUmLancamento } from './portas.ts';

export async function marcarSeSuspeito({
  suspeitas,
  pacote,
  lancamento,
  resultado,
}: {
  readonly suspeitas: MarcadorDeSuspeitas | undefined;
  readonly pacote: PacoteDoCampo;
  readonly lancamento: LancamentoDoCampo;
  readonly resultado: ResultadoDeUmLancamento;
}): Promise<void> {
  if (!resultado.ok || resultado.valor.situacao !== 'aceito' || resultado.valor.repeticao !== 'primeira_vez') return;
  try {
    await marcarSuspeitasDoLancamento(suspeitas, pacote, lancamento);
  } catch {
    return;
  }
}
