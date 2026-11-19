/**
 * Política de atualização do PWA (issue #7).
 *
 * Separa duas perguntas que antes eram uma só:
 *   1. "Existe versão nova?"      → sempre informamos (ver PWAUpdateToast).
 *   2. "Dá para trocar agora?"    → só sem registros esperando envio; com pendência a
 *                                    troca é opcional e pede confirmação.
 *
 * Escalonamento: uma versão que fica esperando por mais de `PRAZO_ATUALIZACAO_MS`, ou
 * cujo aviso foi dispensado `MAX_DISPENSAS` vezes, é aplicada na PRÓXIMA abertura do
 * app (nunca na mesma sessão em que foi detectada), com aviso na tela. Assim uma
 * correção no código de sincronização sempre chega ao aparelho, mesmo com um registro
 * parado na fila.
 *
 * Os dados NÃO correm risco na troca: a outbox mora no IndexedDB, que sobrevive à
 * nova versão. O único cuidado é não recarregar no meio de um envio em andamento
 * (`aguardarEnvioEmVoo`); mesmo assim o envio é idempotente (chave = id do item) e a
 * outbox devolve itens `enviando` para `pendente` ao reabrir.
 */

export const PRAZO_ATUALIZACAO_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_DISPENSAS = 3;
/** Se a troca forçada não "pegou", não tenta de novo em laço: volta ao modo manual. */
export const INTERVALO_MIN_ENTRE_FORCADAS_MS = 10 * 60 * 1000;
export const CHAVE_REGISTRO = 'sal:atualizacao-pwa';

export interface RegistroAtualizacao {
  /** Build do app que está rodando quando a versão nova foi vista pela 1ª vez. */
  build: string;
  /** Epoch ms da primeira detecção. */
  desde: number;
  dispensadas: number;
  ultimaForcadaEm?: number;
}

export type SituacaoDaFila =
  | { tipo: 'contada'; aguardando: number; emEnvio: number }
  | { tipo: 'desconhecida' };

export type ModoAtualizacao = 'livre' | 'bloqueado' | 'forcado';

export function decidirModo(entrada: {
  situacao: SituacaoDaFila;
  registro: RegistroAtualizacao;
  agora: number;
  novoNestaSessao: boolean;
}): ModoAtualizacao {
  const { situacao, registro, agora, novoNestaSessao } = entrada;
  const vencida = agora - registro.desde >= PRAZO_ATUALIZACAO_MS;
  const insistiu = registro.dispensadas >= MAX_DISPENSAS;
  const tentouHaPouco =
    registro.ultimaForcadaEm !== undefined && agora - registro.ultimaForcadaEm < INTERVALO_MIN_ENTRE_FORCADAS_MS;
  if (!novoNestaSessao && (vencida || insistiu) && !tentouHaPouco) return 'forcado';
  if (situacao.tipo === 'contada' && situacao.aguardando === 0) return 'livre';
  return 'bloqueado';
}

// ─── Registro persistido (localStorage; nunca derruba o app) ───────────────

let primeiraDeteccaoDaSessao: boolean | undefined;

function ler(): RegistroAtualizacao | null {
  try {
    const bruto = localStorage.getItem(CHAVE_REGISTRO);
    if (!bruto) return null;
    const r = JSON.parse(bruto) as Partial<RegistroAtualizacao>;
    if (typeof r?.build !== 'string' || typeof r.desde !== 'number' || typeof r.dispensadas !== 'number') return null;
    return r as RegistroAtualizacao;
  } catch {
    return null;
  }
}

function gravar(r: RegistroAtualizacao): void {
  try {
    localStorage.setItem(CHAVE_REGISTRO, JSON.stringify(r));
  } catch {
    /* sem armazenamento: a política vale só nesta sessão */
  }
}

/** Chamada quando o SW novo é detectado. `novoNestaSessao`: o registro nasceu agora. */
export function registrarDeteccao(
  build: string,
  agora: number,
): { registro: RegistroAtualizacao; novoNestaSessao: boolean } {
  const existente = ler();
  if (existente && existente.build === build) {
    if (primeiraDeteccaoDaSessao === undefined) primeiraDeteccaoDaSessao = false;
    return { registro: existente, novoNestaSessao: primeiraDeteccaoDaSessao };
  }
  const registro: RegistroAtualizacao = { build, desde: agora, dispensadas: 0 };
  gravar(registro);
  primeiraDeteccaoDaSessao = true;
  return { registro, novoNestaSessao: true };
}

function atualizar(build: string, mudar: (r: RegistroAtualizacao) => RegistroAtualizacao): RegistroAtualizacao {
  const atual = ler();
  const base = atual && atual.build === build ? atual : { build, desde: Date.now(), dispensadas: 0 };
  const novo = mudar(base);
  gravar(novo);
  return novo;
}

export function registrarDispensa(build: string): RegistroAtualizacao {
  return atualizar(build, (r) => ({ ...r, dispensadas: r.dispensadas + 1 }));
}

export function registrarForcada(build: string, agora: number): RegistroAtualizacao {
  return atualizar(build, (r) => ({ ...r, ultimaForcadaEm: agora }));
}

export function limparRegistro(): void {
  try {
    localStorage.removeItem(CHAVE_REGISTRO);
  } catch {
    /* ignora */
  }
}

/** Só para testes. */
export function __reiniciarPoliticaAtualizacao(): void {
  primeiraDeteccaoDaSessao = undefined;
}

/**
 * Espera um envio em andamento (`enviando`) terminar antes de recarregar a página.
 * Tem teto: um item preso em `enviando` não pode segurar a troca para sempre.
 */
export async function aguardarEnvioEmVoo(
  ler: () => Promise<SituacaoDaFila>,
  { passoMs = 500, maxMs = 15_000 }: { passoMs?: number; maxMs?: number } = {},
): Promise<void> {
  let esperado = 0;
  for (;;) {
    const s = await ler();
    if (s.tipo !== 'contada' || s.emEnvio === 0) return;
    if (esperado >= maxMs) return;
    await new Promise((r) => setTimeout(r, passoMs));
    esperado += passoMs;
  }
}
