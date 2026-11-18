/**
 * Liga a outbox do app: registra todos os executores e migradores das filas
 * antigas, liga o banco local (reaplicador do pacote de campo e contador de
 * pendências) e inicia o processamento (recuperação de `enviando`, migração,
 * disparos por `online`, `visibilitychange` e a cada 60 s).
 *
 * Fica fora do `index.ts` para não criar import circular (os executores
 * importam `@/lib/outbox`). É chamado uma vez, no `App.tsx`.
 */
import {
  iniciarOutbox,
  obterOutbox,
  processarAgora,
  registrarExecutores,
  registrarMigradores,
  type ItemOutbox,
  type Outbox,
} from './index';
import { EVENTO_SESSAO_PRONTA } from '@/lib/sessaoPronta';
import {
  bancoLocal,
  definirContadorDePendencias,
  definirReaplicadorOtimista,
  type BancoLocal,
  type Escopo,
  type ResumoPendenciasLocal,
} from '@/lib/bancoLocal';
import { bancoDoEscopo, escopoDoItem } from './bancoLocalSalCampo';
import { migradorBancoOutboxAntigo } from './migracao/bancoOutboxAntigo';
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
    // Primeiro a fila da versão anterior da outbox (mesmos ids, mesma ordem).
    migradorBancoOutboxAntigo,
    ...migradoresCampoETransferencia,
    ...migradoresRebanho,
    ...migradoresSuplementosConfinamentoReposicao,
  ]);
}

async function itensDoEscopo(db: BancoLocal, escopo: Escopo): Promise<ItemOutbox[]> {
  const itens = (await db.outbox.toArray()) as unknown as ItemOutbox[];
  return itens.filter((item) => escopoDoItem(item) === escopo);
}

/**
 * Chamado pelo pacote de campo DENTRO da transação que troca as linhas do
 * escopo pelas do servidor: reaplica os efeitos dos lançamentos ainda não
 * enviados (morte pendente volta a descontar do lote, batida pendente volta a
 * baixar o estoque). Só usa tabelas do próprio `db` (estão na transação).
 * Conjunto que o pacote não trouxe mantém as linhas com `_pendentes`, e o
 * efeito já marcado não é aplicado de novo (ver `otimista.ts`).
 */
export function criarReaplicadorDoPacote(outbox: Pick<Outbox, 'reaplicarEfeitosPendentes'>) {
  return async (escopo: Escopo, db: BancoLocal): Promise<void> => {
    const itens = await itensDoEscopo(db, escopo);
    // Sempre chama: com a fila vazia ainda limpa as marcas órfãs (#57).
    await outbox.reaplicarEfeitosPendentes(bancoDoEscopo(db, escopo), itens);
  };
}

/** Pendências do escopo, para "Pronto para o campo" e o pacote de campo. */
export async function contarPendenciasDoEscopo(escopo: Escopo): Promise<ResumoPendenciasLocal> {
  const itens = await itensDoEscopo(bancoLocal(), escopo);
  const comProblema = itens.filter((i) => i.estado === 'falhou').length;
  return { aguardando: itens.length - comProblema, comProblema };
}

/** Liga a outbox ao banco local (`src/lib/bancoLocal.ts`). Devolve o desligar. */
export function ligarBancoLocal(outbox: Pick<Outbox, 'reaplicarEfeitosPendentes'> = obterOutbox()): () => void {
  definirReaplicadorOtimista(criarReaplicadorDoPacote(outbox));
  definirContadorDePendencias(contarPendenciasDoEscopo);
  return () => {
    definirReaplicadorOtimista(null);
    definirContadorDePendencias(null);
  };
}

/** Registra tudo e inicia a outbox. Devolve a função que para os disparos. */
export function ligarOutbox(): () => void {
  registrarTudo();
  const desligarBancoLocal = ligarBancoLocal();
  const parar = iniciarOutbox();
  // A sessão ficou pronta (token renovado ao reconectar): envia na hora.
  const aoSessaoPronta = () => { void processarAgora(); };
  window.addEventListener(EVENTO_SESSAO_PRONTA, aoSessaoPronta);
  return () => {
    window.removeEventListener(EVENTO_SESSAO_PRONTA, aoSessaoPronta);
    desligarBancoLocal();
    parar();
  };
}
