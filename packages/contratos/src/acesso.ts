import { PAPEIS_DA_MAXIMA_CONVIDAVEIS, PERFIS_DO_CONVITE_DA_FAZENDA, TAMANHO_MINIMO_DA_SENHA } from '@central/dominio';
import { z } from 'zod';

const TAMANHO_DO_NOME = 120;
const TAMANHO_DO_EMAIL = 254;
const TAMANHO_DA_SENHA = 72;
const RETIROS_POR_CONVITE = 50;
const TAMANHO_DO_TOKEN = 43;
const TAMANHO_MAXIMO_DO_ID_DO_APARELHO = 80;

const nome = z.string().trim().min(1).max(TAMANHO_DO_NOME);
const token = z.string().regex(new RegExp(`^[A-Za-z0-9_-]{${String(TAMANHO_DO_TOKEN)}}$`));

export const esquemaDoAlvoDoConvite = z.discriminatedUnion('tipo', [
  z.strictObject({
    tipo: z.literal('fazenda'),
    fazendaId: z.uuid(),
    perfil: z.enum(PERFIS_DO_CONVITE_DA_FAZENDA),
    retiros: z.array(z.uuid()).max(RETIROS_POR_CONVITE),
  }),
  z.strictObject({
    tipo: z.literal('maxima'),
    papel: z.enum(PAPEIS_DA_MAXIMA_CONVIDAVEIS),
    regiaoId: z.uuid().nullable(),
  }),
]);

export const esquemaDoPedidoDoConvite = z.discriminatedUnion('tipo', [
  z.strictObject({
    tipo: z.literal('criar'),
    id: z.uuid(),
    email: z.string().trim().max(TAMANHO_DO_EMAIL),
    nome,
    alvo: esquemaDoAlvoDoConvite,
  }),
  z.strictObject({ tipo: z.literal('revogar'), id: z.uuid(), versao: z.int().min(1) }),
]);

export const esquemaDoAceiteDoConvite = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('abrir'), token }),
  z.strictObject({
    tipo: z.literal('aceitar'),
    token,
    nome,
    senha: z.string().min(TAMANHO_MINIMO_DA_SENHA).max(TAMANHO_DA_SENHA),
  }),
]);

export const esquemaDoConviteAberto = z.strictObject({
  quemConvidou: z.string(),
  lugar: z.string(),
  alvo: esquemaDoAlvoDoConvite,
  nomesDosRetiros: z.array(z.string()),
  emailMascarado: z.string(),
  expiraEm: z.string(),
});

export const esquemaDoConviteCriado = z.strictObject({
  id: z.uuid(),
  token,
  expiraEm: z.string(),
  emailEnviado: z.boolean().optional(),
});

export const esquemaDoConviteRevogado = z.strictObject({ id: z.uuid(), versao: z.int() });

export const esquemaDoConviteAceito = z.strictObject({ email: z.string() });

export const esquemaDoPedidoDaPessoaSemEmail = z.strictObject({
  fazendaId: z.uuid(),
  nome,
  nomeDeUsuario: z.string().trim().min(1).max(32).optional(),
  perfil: z.enum(PERFIS_DO_CONVITE_DA_FAZENDA),
  retiros: z.array(z.uuid()).max(RETIROS_POR_CONVITE).default([]),
});

export const esquemaDaPessoaSemEmailCriada = z.strictObject({
  nomeDeUsuario: z.string(),
  codigo: z.string().regex(/^\d{6}$/),
});

export const esquemaDoPrimeiroAcesso = z.strictObject({
  usuario: z.string().trim().min(1).max(32),
  codigo: z.string().regex(/^\d{6}$/),
  novaSenha: z.string().min(TAMANHO_MINIMO_DA_SENHA).max(TAMANHO_DA_SENHA),
  aparelhoId: z.string().trim().min(1).max(TAMANHO_MAXIMO_DO_ID_DO_APARELHO).optional(),
});

export const esquemaDoPrimeiroAcessoConcluido = z.strictObject({ concluido: z.literal(true) });

export const esquemaDaNovaSenhaProvisoria = z.strictObject({
  fazendaId: z.uuid(),
  usuarioId: z.uuid(),
});

export const esquemaDaNovaSenhaProvisoriaGerada = z.strictObject({ codigo: z.string().length(6) });

export type PedidoDoConvite = z.infer<typeof esquemaDoPedidoDoConvite>;
export type AceiteDoConvite = z.infer<typeof esquemaDoAceiteDoConvite>;
export type PedidoDaPessoaSemEmail = z.infer<typeof esquemaDoPedidoDaPessoaSemEmail>;
export type PessoaSemEmailCriada = z.infer<typeof esquemaDaPessoaSemEmailCriada>;
export type PedidoDoPrimeiroAcesso = z.infer<typeof esquemaDoPrimeiroAcesso>;
export type PedidoDaNovaSenhaProvisoria = z.infer<typeof esquemaDaNovaSenhaProvisoria>;
export type NovaSenhaProvisoriaGerada = z.infer<typeof esquemaDaNovaSenhaProvisoriaGerada>;
