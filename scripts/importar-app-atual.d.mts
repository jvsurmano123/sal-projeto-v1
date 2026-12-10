export type ExecutorDoImportador = (
  programa: string,
  argumentos: string[],
  opcoes: { input?: string; env?: Record<string, string | undefined>; stdio?: unknown; encoding?: string },
) => { status: number | null; stdout?: string | null; stderr?: string | null };

export function idDeterministico(chave: string): string;

export function importarAppAtual(entrada: {
  url: string;
  ambiente?: Record<string, string | undefined>;
  executar?: ExecutorDoImportador;
  gerarId?: (chave: string) => string;
  agora?: Date | string;
}):
  | { ok: true; ambiente: string; destino: string; contagens: Record<string, unknown>; erro?: undefined }
  | { ok: false; erro: string; contagens?: undefined };
