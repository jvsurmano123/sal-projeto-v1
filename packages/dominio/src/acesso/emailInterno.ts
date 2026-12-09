export const DOMINIO_INTERNO = 'sem-email.central.invalid';

export function emailInternoDoUsuario(usuario: string): string {
  return `${usuario.trim().toLowerCase()}@${DOMINIO_INTERNO}`;
}

export function ehEmailDoDominioInterno(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${DOMINIO_INTERNO}`);
}
