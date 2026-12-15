import type { PerfilDaFazenda } from '../autorizacao/perfilDaFazenda.ts';

export const TAMANHO_DO_CODIGO_PROVISORIO = 6;
export const VALIDADE_DO_CODIGO_PROVISORIO_EM_DIAS = 7;
export const VALIDADE_DO_CODIGO_DO_DONO_EM_HORAS = 24;
export const TENTATIVAS_ATE_O_AVISO_AO_DONO = 5;
const CINCO_MINUTOS = 5;
const QUINZE_MINUTOS = 15;
const SESSENTA_MINUTOS = 60;
const DUZENTOS_E_QUARENTA_MINUTOS = 240;
export const ESPERAS_DO_PRIMEIRO_ACESSO_EM_MINUTOS = [
  1,
  CINCO_MINUTOS,
  QUINZE_MINUTOS,
  SESSENTA_MINUTOS,
  DUZENTOS_E_QUARENTA_MINUTOS,
] as const;

const MS_DA_HORA = 3_600_000;
const MS_DO_DIA = 86_400_000;
const FORMATO_DO_CODIGO = /^\d{6}$/;

export function codigoProvisorioValido(codigo: string): boolean {
  return FORMATO_DO_CODIGO.test(codigo);
}

export function esperaEmMinutosDepoisDoErro(erros: number): number {
  if (erros <= 0) return 0;
  const indice = Math.min(erros, ESPERAS_DO_PRIMEIRO_ACESSO_EM_MINUTOS.length) - 1;
  return ESPERAS_DO_PRIMEIRO_ACESSO_EM_MINUTOS[indice] ?? 0;
}

export function deveAvisarODono(erros: number): boolean {
  return erros === TENTATIVAS_ATE_O_AVISO_AO_DONO;
}

export function validadeDoCodigoProvisorioEmMs(perfil: PerfilDaFazenda): number {
  return perfil === 'admin'
    ? VALIDADE_DO_CODIGO_DO_DONO_EM_HORAS * MS_DA_HORA
    : VALIDADE_DO_CODIGO_PROVISORIO_EM_DIAS * MS_DO_DIA;
}

export function expiraEmDoCodigoProvisorio(criadoEm: string, perfil: PerfilDaFazenda): string {
  return new Date(new Date(criadoEm).getTime() + validadeDoCodigoProvisorioEmMs(perfil)).toISOString();
}

export function codigoProvisorioVencido(expiraEm: string, agora: string): boolean {
  return new Date(expiraEm).getTime() <= new Date(agora).getTime();
}
