export type ClassificacaoDoComando =
  | { tipo: 'permitido' }
  | { tipo: 'proibido'; motivo: string }
  | { tipo: 'remocao'; classe: string; nome: string; tabela: string }
  | { tipo: 'criacao'; classe: string; nome: string; tabela: string };

export type ProblemaDoComando = { rotulo: string; motivo: string };

export type MigrationForaDosPermitidos = { arquivo: string; proibidos: ProblemaDoComando[] };

export declare const CRIACAO_PERMITIDA: RegExp;
export declare const CRIACAO_DE_ESTRUTURA: RegExp;
export declare const ESCRITA_DE_ENTRADA: RegExp;
export declare const ALTERACAO_PERMITIDA: RegExp;

export function comandosDoSql(sql: string): string[];
export function rotuloDoComando(comando: string): string;
export function classificarComando(comando: string): ClassificacaoDoComando;
export function comandosForaDosPermitidos(sql: string): ProblemaDoComando[];
export function migrationsForaDosPermitidos(
  migrations: ReadonlyArray<{ arquivo: string }>,
  raiz: string,
  pasta: string,
): MigrationForaDosPermitidos[];
