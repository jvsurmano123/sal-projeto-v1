export declare const REF_DE_PRODUCAO: string;
export declare const APROVACAO_DE_PRODUCAO: RegExp;

export type Conexao = { host: string; porta: string; usuario: string; senha: string; banco: string; ssl?: boolean };

export function resolverDestino(
  url: string,
  ambiente?: Record<string, string | undefined>,
):
  | {
      ok: true;
      ambiente: 'local' | 'homologacao' | 'producao';
      destino: string;
      conexao: Conexao;
      aprovacao?: string;
      erro?: undefined;
    }
  | { ok: false; erro: string; ambiente?: undefined };

export function lerServidorRemoto(
  url: string,
): { ok: true; ref: string; conexao: Conexao; erro?: undefined } | { ok: false; erro: string; ref?: undefined };
