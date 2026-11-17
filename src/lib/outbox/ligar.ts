/**
 * Liga a outbox do app: registra todos os executores e migradores das filas
 * antigas e inicia o processamento (recuperação de `enviando`, migração,
 * disparos por `online`, `visibilitychange` e a cada 60 s).
 *
 * Fica fora do `index.ts` para não criar import circular (os executores
 * importam `@/lib/outbox`). É chamado uma vez, no `App.tsx`.
 */
import { iniciarOutbox, processarAgora, registrarExecutores, registrarMigradores } from './index';
import { EVENTO_SESSAO_PRONTA } from '@/lib/sessaoPronta';
import { executoresCampoETransferencia } from './executores/campoETransferencia';
import { migradoresCampoETransferencia } from './migracao/campoETransferencia';
import { executoresRebanho } from './executores/rebanho';
import { migradoresRebanho } from './migracao/rebanho';
import { executoresSuplementosConfinamentoReposicao } from './executores/suplementosConfinamentoReposicao';
import { migradoresSuplementosConfinamentoReposicao } from './migracao/suplementosConfinamentoReposicao';

let registrado = false;

/** Registra executores e migradores (idempotente). */
export function registrarTudo(): void {
  if (registrado) return;
  registrado = true;
  registrarExecutores([
    ...executoresCampoETransferencia,
    ...executoresRebanho,
    ...executoresSuplementosConfinamentoReposicao,
  ]);
  registrarMigradores([
    ...migradoresCampoETransferencia,
    ...migradoresRebanho,
    ...migradoresSuplementosConfinamentoReposicao,
  ]);
}

/** Registra tudo e inicia a outbox. Devolve a função que para os disparos. */
export function ligarOutbox(): () => void {
  registrarTudo();
  const parar = iniciarOutbox();
  // A sessão ficou pronta (token renovado ao reconectar): envia na hora.
  const aoSessaoPronta = () => { void processarAgora(); };
  window.addEventListener(EVENTO_SESSAO_PRONTA, aoSessaoPronta);
  return () => {
    window.removeEventListener(EVENTO_SESSAO_PRONTA, aoSessaoPronta);
    parar();
  };
}
