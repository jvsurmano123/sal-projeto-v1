import type {
  CofreDeTokens,
  ContasDeAcesso,
  DetalhesDoConvite,
  FalhaDaGravacaoDoConvite,
  FalhaDeConexao,
  RepositorioDeConvites,
} from '@central/aplicacao';
import {
  falha,
  PAPEIS_DA_MAXIMA_CONVIDAVEIS,
  PERFIS_DO_CONVITE_DA_FAZENDA,
  sucesso,
  type AlvoDoConvite,
  type Convite,
  type Resultado,
  type SituacaoDoEmail,
} from '@central/dominio';
import { z } from 'zod';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const BYTES_DO_TOKEN = 32;
const EMAIL_JA_CADASTRADO = new Set(['email_exists', 'user_already_exists']);

const FALHA_PELO_CODIGO: Readonly<Partial<Record<string, FalhaDaGravacaoDoConvite>>> = {
  '40001': { codigo: 'registro_desatualizado' },
  '42501': { codigo: 'acao_fora_do_perfil' },
  '23503': { codigo: 'registro_recusado' },
  '23514': { codigo: 'registro_recusado' },
  '23505': { codigo: 'registro_recusado' },
  P0002: { codigo: 'registro_recusado' },
  LG005: { codigo: 'registro_recusado' },
};

const esquemaDaLinha = z.object({
  id: z.string(),
  versao: z.number(),
  alvo: z.enum(['fazenda', 'maxima']),
  fazenda_id: z.string().nullable(),
  perfil: z.enum(PERFIS_DO_CONVITE_DA_FAZENDA).nullable(),
  retiros: z.array(z.string()),
  regiao_id: z.string().nullable(),
  papel_maxima: z.enum(PAPEIS_DA_MAXIMA_CONVIDAVEIS).nullable(),
  email: z.string(),
  nome: z.string(),
  criado_por: z.string(),
  expira_em: z.string(),
  situacao: z.enum(['pendente', 'aceito', 'revogado']),
});

type LinhaDoConvite = z.infer<typeof esquemaDaLinha>;

const esquemaDosDetalhes = z.object({
  quemConvidou: z.string(),
  fazenda: z.string().nullable(),
  regiao: z.string().nullable(),
  nomesDosRetiros: z.array(z.string()),
});

export function papelTemRegiao(papel: string): boolean {
  return papel === 'consultor' || papel === 'gestor';
}

function alvoDaLinha(linha: LinhaDoConvite): AlvoDoConvite {
  if (linha.alvo === 'fazenda' && linha.fazenda_id !== null && linha.perfil !== null) {
    return { tipo: 'fazenda', fazendaId: linha.fazenda_id, perfil: linha.perfil, retiros: linha.retiros };
  }
  if (linha.papel_maxima !== null && (linha.regiao_id !== null || !papelTemRegiao(linha.papel_maxima))) {
    return { tipo: 'maxima', papel: linha.papel_maxima, regiaoId: linha.regiao_id };
  }
  throw new Error('convite com alvo incompleto');
}

export function conviteDaLinha(linha: LinhaDoConvite): Convite {
  return {
    id: linha.id,
    versao: linha.versao,
    email: linha.email,
    nome: linha.nome,
    alvo: alvoDaLinha(linha),
    criadoPor: linha.criado_por,
    expiraEm: new Date(linha.expira_em).toISOString(),
    situacao: linha.situacao,
  };
}

export function linhaDoConvite(convite: Convite) {
  const { alvo } = convite;
  return {
    id: convite.id,
    alvo: alvo.tipo,
    fazenda_id: alvo.tipo === 'fazenda' ? alvo.fazendaId : null,
    perfil: alvo.tipo === 'fazenda' ? alvo.perfil : null,
    retiros: alvo.tipo === 'fazenda' ? [...alvo.retiros] : [],
    regiao_id: alvo.tipo === 'maxima' && papelTemRegiao(alvo.papel) ? alvo.regiaoId : null,
    papel_maxima: alvo.tipo === 'maxima' ? alvo.papel : null,
    email: convite.email,
    nome: convite.nome,
    expira_em: convite.expiraEm,
  };
}

export function detalhesDoJson(json: unknown): DetalhesDoConvite | null {
  if (json === null || typeof json !== 'object') return null;
  const campo = (nome: string): unknown => Reflect.get(json, nome);
  const linha = esquemaDaLinha.parse({
    id: campo('id'),
    versao: campo('versao'),
    alvo: campo('alvo'),
    fazenda_id: campo('fazendaId'),
    perfil: campo('perfil'),
    retiros: campo('retiros'),
    regiao_id: campo('regiaoId'),
    papel_maxima: campo('papelMaxima'),
    email: campo('email'),
    nome: campo('nome'),
    criado_por: campo('criadoPor'),
    expira_em: campo('expiraEm'),
    situacao: campo('situacao'),
  });
  const detalhes = esquemaDosDetalhes.parse(json);
  return {
    ...conviteDaLinha(linha),
    quemConvidou: detalhes.quemConvidou,
    lugar: detalhes.fazenda ?? detalhes.regiao ?? '',
    nomesDosRetiros: detalhes.nomesDosRetiros,
  };
}

type RespostaDoRpc = { readonly error: { readonly code: string } | null; readonly status: number };

function resultadoDoRpc(resposta: RespostaDoRpc): Resultado<null, FalhaDaGravacaoDoConvite> {
  if (resposta.error === null) return sucesso(null);
  return falha(FALHA_PELO_CODIGO[resposta.error.code] ?? falhaDoSupabase(resposta.status));
}

function padraoExatoDoIlike(texto: string): string {
  return texto.replace(/[\\%_]/g, (caractere) => `\\${caractere}`);
}

export async function lerSituacaoDoEmailSupabase(
  cliente: ClienteDoServidor,
  email: string,
): Promise<Resultado<SituacaoDoEmail, FalhaDeConexao>> {
  const procurado = email.trim().toLowerCase();
  const lidos = await cliente.from('usuario').select('id, tipo, email').ilike('email', padraoExatoDoIlike(procurado));
  if (lidos.error !== null) return falha(falhaDoSupabase(lidos.status));
  const usuarios = lidos.data.filter((usuario) => usuario.email?.toLowerCase() === procurado);
  if (usuarios.some((usuario) => usuario.tipo === 'fazenda')) return sucesso('fazenda');
  const ids = usuarios.map((usuario) => usuario.id);
  if (ids.length === 0) return sucesso('livre');
  const equipe = await cliente.from('equipe_maxima').select('usuario_id').in('usuario_id', ids).eq('ativo', true);
  if (equipe.error !== null) return falha(falhaDoSupabase(equipe.status));
  return sucesso(equipe.data.length > 0 ? 'na_equipe' : 'livre');
}

export function criarRepositorioDeConvitesSupabase(cliente: ClienteDoServidor): RepositorioDeConvites {
  return {
    lerPeloResumo: async (resumo) => {
      const { data, error, status } = await cliente.rpc('convite_pelo_resumo', { p_resumo: resumo });
      return error === null ? sucesso(detalhesDoJson(data)) : falha(falhaDoSupabase(status));
    },
    lerPeloId: async (id) => {
      const { data, error, status } = await cliente.from('convite').select().eq('id', id).maybeSingle();
      if (error !== null) return falha(falhaDoSupabase(status));
      return sucesso(data === null ? null : conviteDaLinha(esquemaDaLinha.parse(data)));
    },
    criar: async (autorId, convite, resumo) =>
      resultadoDoRpc(
        await cliente.rpc('criar_convite', { p_autor_id: autorId, p_linha: linhaDoConvite(convite), p_resumo: resumo }),
      ),
    revogar: async (autorId, id, versaoEsperada) =>
      resultadoDoRpc(
        await cliente.rpc('revogar_convite', { p_autor_id: autorId, p_id: id, p_versao_esperada: versaoEsperada }),
      ),
    aceitar: async (conviteId, usuarioId, nome) =>
      resultadoDoRpc(
        await cliente.rpc('aceitar_convite', { p_convite_id: conviteId, p_usuario_id: usuarioId, p_nome: nome }),
      ),
    lerSituacaoDoEmail: (email) => lerSituacaoDoEmailSupabase(cliente, email),
  };
}

function paraBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

async function resumir(token: string): Promise<string> {
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(resumo)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const cofreDeTokensDoServidor: CofreDeTokens = {
  sortear: async () => {
    const token = paraBase64Url(crypto.getRandomValues(new Uint8Array(BYTES_DO_TOKEN)));
    return { token, resumo: await resumir(token) };
  },
  resumir,
};

export type ClienteDeLogin = {
  readonly auth: {
    readonly signInWithPassword: (credenciais: { readonly email: string; readonly password: string }) => Promise<{
      readonly data: { readonly user: { readonly id: string } | null };
      readonly error: { readonly message: string } | null;
    }>;
  };
};

export function conferirSenhaComClienteDescartavel(
  criarClienteDeLogin: () => ClienteDeLogin,
): ContasDeAcesso['entrar'] {
  return async (email, senha) => {
    const descartavel = criarClienteDeLogin();
    const { data, error } = await descartavel.auth.signInWithPassword({ email, password: senha });
    if (error === null && data.user !== null) return sucesso(data.user.id);
    return falha({ codigo: 'senha_invalida' });
  };
}

export function criarContasDeAcessoSupabase(
  cliente: ClienteDoServidor,
  criarClienteDeLogin: () => ClienteDeLogin,
): ContasDeAcesso {
  return {
    criarConta: async (email, senha) => {
      const { data, error } = await cliente.auth.admin.createUser({ email, password: senha, email_confirm: true });
      if (error === null) return sucesso(data.user.id);
      if (error.code !== undefined && EMAIL_JA_CADASTRADO.has(error.code)) return falha({ codigo: 'conta_existente' });
      return falha({ codigo: 'falha_no_servidor' });
    },
    entrar: conferirSenhaComClienteDescartavel(criarClienteDeLogin),
    desfazerConta: async (usuarioId) => {
      await cliente.auth.admin.deleteUser(usuarioId);
    },
  };
}
