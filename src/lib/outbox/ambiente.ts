/**
 * O que a outbox precisa saber do mundo lá fora: há internet? há sessão? que
 * horas são? Isolado aqui para os testes injetarem um ambiente falso e para a
 * troca da detecção de rede ser num lugar só.
 */
export interface AmbienteOutbox {
  temInternet(): Promise<boolean>;
  sessaoPronta(): Promise<boolean>;
  agora(): number;
}

/**
 * Ambiente real (navegador).
 *
 * PROVISÓRIO: `temInternet` usa só `navigator.onLine`, que diz "online" em
 * Wi-Fi sem saída para a internet. Trocar por `temInternetDeVerdade()` de
 * `@/lib/rede`, que a frente offline-sessao-sw está criando.
 */
export const ambienteNavegador: AmbienteOutbox = {
  async temInternet() {
    return typeof navigator === 'undefined' || navigator.onLine !== false;
  },
  async sessaoPronta() {
    try {
      const { supabase } = await import('@/lib/supabase');
      const { data } = await supabase.auth.getSession();
      return !!data?.session;
    } catch {
      return false;
    }
  },
  agora() {
    return Date.now();
  },
};
