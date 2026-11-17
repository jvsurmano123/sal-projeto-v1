/**
 * Dono dos dados locais do aparelho (filas offline e caches).
 *
 * As filas offline não guardam de quem são: cada motor de envio usa a sessão
 * que estiver ativa na hora. Se a sessão de A expira (ou é revogada) sem ele
 * tocar em "Sair" e B entra no mesmo aparelho, B enviaria os registros de A
 * com a sessão dele, e veria os caches da fazenda de A.
 *
 * Para evitar isso, o app grava o id de quem é dono dos dados locais. Quando
 * outra pessoa entra, tudo é apagado como no logout (com aviso se havia
 * registros não enviados) antes de qualquer envio ou leitura de cache.
 */
import { contarPendentesDeSync, limparDadosLocais } from '@/lib/limparDadosLocais';

/** Chave do localStorage com o id do usuário dono das filas e caches. */
export const CHAVE_DONO_DADOS_LOCAIS = 'dono_dados_locais';
/** Cópia da sessão que o `useAuth` guarda (usada para descobrir o dono em aparelhos antigos). */
const CHAVE_SESSAO_APP = 'sb-session';

export function lerDonoDosDadosLocais(): string | null {
  try {
    return localStorage.getItem(CHAVE_DONO_DADOS_LOCAIS);
  } catch {
    return null;
  }
}

export function definirDonoDosDadosLocais(userId: string): void {
  try {
    localStorage.setItem(CHAVE_DONO_DADOS_LOCAIS, userId);
  } catch {
    /* armazenamento indisponível */
  }
}

/**
 * Aparelhos que já tinham dados antes desta marcação: o dono é quem estava na
 * última sessão gravada pelo app (`sb-session`).
 */
function donoLegado(): string | null {
  try {
    const bruto = localStorage.getItem(CHAVE_SESSAO_APP);
    if (!bruto) return null;
    const id = JSON.parse(bruto)?.user?.id;
    return typeof id === 'string' && id ? id : null;
  } catch {
    return null;
  }
}

export interface ResultadoTrocaDeUsuario {
  /** Os dados locais eram de outra pessoa e foram apagados. */
  trocouDeUsuario: boolean;
  /** Registros não enviados da pessoa anterior que foram descartados. */
  pendentesDescartados: number;
}

/** Evita duas limpezas simultâneas (init do useAuth e evento do Supabase). */
let emAndamento: Promise<ResultadoTrocaDeUsuario> | null = null;
let emAndamentoPara: string | null = null;

/**
 * Garante que os dados locais pertencem a `userId`.
 *
 * - Sem dono conhecido: `userId` passa a ser o dono (nada é apagado).
 * - Dono igual: nada muda.
 * - Dono diferente: conta os registros não enviados, apaga filas e caches como
 *   no logout (mas mantém a sessão nova do Supabase e o convite pendente) e
 *   registra `userId` como dono.
 */
export async function garantirDonoDosDadosLocais(userId: string): Promise<ResultadoTrocaDeUsuario> {
  if (emAndamento && emAndamentoPara === userId) return emAndamento;

  const executar = async (): Promise<ResultadoTrocaDeUsuario> => {
    const dono = lerDonoDosDadosLocais() ?? donoLegado();
    if (!dono || dono === userId) {
      definirDonoDosDadosLocais(userId);
      return { trocouDeUsuario: false, pendentesDescartados: 0 };
    }

    const pendentesDescartados = await contarPendentesDeSync();
    await limparDadosLocais({ preservarSessao: true });
    definirDonoDosDadosLocais(userId);
    return { trocouDeUsuario: true, pendentesDescartados };
  };

  emAndamentoPara = userId;
  emAndamento = executar().finally(() => {
    emAndamento = null;
    emAndamentoPara = null;
  });
  return emAndamento;
}

/** Texto do aviso quando registros da pessoa anterior foram descartados. */
export function avisoPendentesDescartados(total: number): string {
  return total === 1
    ? 'Havia 1 registro não enviado de outro usuário neste aparelho. Ele foi descartado junto com os dados locais.'
    : `Havia ${total} registros não enviados de outro usuário neste aparelho. Eles foram descartados junto com os dados locais.`;
}

// ─── Sessão encerrada sem "Sair" ─────────────────────────────────────────────

let saidaVoluntaria = false;

/** Marca que o próximo SIGNED_OUT vem do botão "Sair" (que já limpa tudo). */
export function marcarSaidaVoluntaria(): void {
  saidaVoluntaria = true;
}

export interface ResultadoSessaoEncerrada {
  /** Os dados locais foram apagados (não havia nada pendente). */
  limpou: boolean;
  /** Registros não enviados que ficaram guardados, isolados, para o mesmo usuário. */
  pendentes: number;
}

/**
 * Sessão expirou ou foi revogada sem a pessoa tocar em "Sair".
 *
 * - Sem registros pendentes: apaga os dados locais, como no logout.
 * - Com pendentes: mantém tudo guardado e isolado. Os envios só acontecem com
 *   sessão; se o mesmo usuário entrar de novo, eles seguem; se outra pessoa
 *   entrar, `garantirDonoDosDadosLocais` descarta tudo antes de enviar.
 *
 * Saída pelo botão "Sair" é ignorada (o `authService.sair` já limpou).
 */
export async function tratarSessaoEncerrada(): Promise<ResultadoSessaoEncerrada | null> {
  if (saidaVoluntaria) {
    saidaVoluntaria = false;
    return null;
  }
  const pendentes = await contarPendentesDeSync();
  if (pendentes > 0) return { limpou: false, pendentes };
  await limparDadosLocais();
  return { limpou: true, pendentes: 0 };
}

/** Só para testes. */
export function __reiniciarEstadoDonoDadosLocais(): void {
  saidaVoluntaria = false;
  emAndamento = null;
  emAndamentoPara = null;
}
