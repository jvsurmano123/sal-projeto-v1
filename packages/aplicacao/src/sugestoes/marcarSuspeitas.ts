import { suspeitasDaDistribuicao, type LancamentoDoCampo, type PacoteDoCampo } from '@central/dominio';
import { marcaDaSuspeita } from './marcaDaSuspeita.ts';
import type { MarcadorDeSuspeitas } from './portas.ts';

export async function marcarSuspeitasDoLancamento(
  marcador: MarcadorDeSuspeitas | undefined,
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
): Promise<number> {
  if (marcador === undefined) return 0;
  let marcadas = 0;
  for (const suspeita of suspeitasDaDistribuicao(pacote, lancamento)) {
    const marca = marcaDaSuspeita(pacote, lancamento, suspeita);
    if (marca === null) continue;
    try {
      const marcada = await marcador.marcar(marca);
      if (marcada.ok && marcada.valor) marcadas += 1;
    } catch {
      continue;
    }
  }
  return marcadas;
}
