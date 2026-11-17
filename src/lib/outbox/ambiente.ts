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
 * - `temInternet`: `temInternetDeVerdade()` pinga o Supabase com timeout curto
 *   (`navigator.onLine` diz "online" em Wi-Fi sem saída para a internet).
 * - `sessaoPronta`: `garantirSessaoPronta()` renova o access token vencido depois
 *   de dias offline; sem isso o envio iria anônimo e o RLS recusaria.
 * Import dinâmico: evita puxar o cliente Supabase nos testes que não precisam.
 */
export const ambienteNavegador: AmbienteOutbox = {
  async temInternet() {
    try {
      const { temInternetDeVerdade } = await import('@/lib/rede');
      return await temInternetDeVerdade();
    } catch {
      return false;
    }
  },
  async sessaoPronta() {
    try {
      const { garantirSessaoPronta } = await import('@/lib/sessaoPronta');
      return await garantirSessaoPronta();
    } catch {
      return false;
    }
  },
  agora() {
    return Date.now();
  },
};
