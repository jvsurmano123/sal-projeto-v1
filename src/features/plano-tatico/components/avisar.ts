import { toast } from 'sonner';

/**
 * Roda uma escrita do Plano tático e avisa: sucesso em toast; erro (já
 * traduzido pelo serviço) em toast e relançado, para o diálogo ficar aberto.
 */
export async function comAviso(acao: () => Promise<void>, sucesso: string): Promise<void> {
  try {
    await acao();
    toast.success(sucesso);
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Não foi possível salvar.');
    throw err;
  }
}

export const MOTIVO_SEM_INTERNET = 'Editar o plano exige internet';
