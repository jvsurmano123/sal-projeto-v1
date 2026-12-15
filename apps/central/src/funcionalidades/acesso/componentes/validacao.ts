import { validarNomeDeUsuario } from '@central/dominio';

const FORMATO_DE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function erroDoEmail(email: string): string | undefined {
  const limpo = email.trim();
  if (limpo === '') return 'Informe o e-mail.';
  if (!FORMATO_DE_EMAIL.test(limpo)) return 'E-mail incompleto. Confira o endereço (ex.: nome@maxima.com.br).';
  return undefined;
}

export function erroDaSenha(senha: string): string | undefined {
  return senha === '' ? 'Informe a senha.' : undefined;
}

export function erroDaEntrada(entrada: string): string | undefined {
  const limpa = entrada.trim();
  if (limpa === '') return 'Informe o e-mail ou o usuário.';
  if (limpa.includes('@')) return erroDoEmail(limpa);
  return validarNomeDeUsuario(limpa).ok
    ? undefined
    : 'Usuário inválido. Use o nome que o dono da fazenda passou (ex.: tonho.vaqueiro).';
}
