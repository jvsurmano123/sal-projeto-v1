import type {
  AdaptadoresDoAcesso,
  CanalDasPessoasSemEmail,
  CanalDosConvites,
  ContaDaSessao,
  ConviteDaLista,
  FalhaDeConexao,
  FalhaDoConvite,
  TermoDaCentral,
} from '@central/aplicacao';
import {
  esquemaDaPessoaSemEmailCriada,
  esquemaDeRespostaDaFuncao,
  esquemaDoAlvoDoConvite,
  esquemaDoConviteAberto,
  esquemaDoConviteAceito,
  esquemaDoConviteCriado,
  esquemaDoConviteRevogado,
  type EsquemaDeEntrada,
} from '@central/contratos';
import {
  CONVITES_NA_LISTA,
  decidirSituacaoDoTermo,
  falha,
  sucesso,
  type Resultado,
  type SituacaoDoConvite,
} from '@central/dominio';
import { FunctionsFetchError, FunctionsHttpError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { criarPreferenciasDaContaSupabase } from './preferenciasDaContaSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const COLUNAS_DO_CONVITE =
  'id, versao, nome, email, alvo, fazenda_id, perfil, retiros, regiao_id, papel_maxima, expira_em, situacao';

async function falhaDaChamada(erro: unknown): Promise<FalhaDoConvite> {
  if (erro instanceof FunctionsFetchError) return { codigo: 'sem_conexao' };
  if (!(erro instanceof FunctionsHttpError) || !(erro.context instanceof Response)) {
    return { codigo: 'falha_no_servidor' };
  }
  const corpo: unknown = await erro.context.json().catch(() => undefined);
  const lida = esquemaDeRespostaDaFuncao(esquemaDoConviteAceito).safeParse(corpo);
  const codigo = lida.success && !lida.data.ok ? lida.data.erros[0]?.codigo : undefined;
  return codigo === undefined || codigo === 'defeito_interno' ? { codigo: 'falha_no_servidor' } : { codigo };
}

type Chamada = { readonly funcao: string; readonly corpo: object };

async function chamar<T>(
  cliente: ClienteSupabase,
  { funcao, corpo }: Chamada,
  esquema: EsquemaDeEntrada<T>,
): Promise<Resultado<T, FalhaDoConvite>> {
  const chamada = await cliente.functions.invoke<unknown>(funcao, { body: { ...corpo } });
  if (chamada.error !== null) return falha(await falhaDaChamada(chamada.error));
  const lida = esquemaDeRespostaDaFuncao(esquema).safeParse(chamada.data);
  return lida.success && lida.data.ok ? sucesso(lida.data.dados) : falha({ codigo: 'falha_no_servidor' });
}

type LinhaDoConvite = {
  readonly id: string;
  readonly versao: number;
  readonly nome: string;
  readonly email: string;
  readonly alvo: string;
  readonly fazenda_id: string | null;
  readonly perfil: string | null;
  readonly retiros: ReadonlyArray<string>;
  readonly regiao_id: string | null;
  readonly papel_maxima: string | null;
  readonly expira_em: string;
  readonly situacao: string;
};

const SITUACOES_DO_CONVITE: ReadonlyArray<SituacaoDoConvite> = ['pendente', 'aceito', 'revogado'];

function situacaoDaLinha(situacao: string): SituacaoDoConvite | undefined {
  return SITUACOES_DO_CONVITE.find((conhecida) => conhecida === situacao);
}

function naLista(linha: LinhaDoConvite): ConviteDaLista | null {
  const alvo = esquemaDoAlvoDoConvite.safeParse(
    linha.alvo === 'fazenda'
      ? { tipo: 'fazenda', fazendaId: linha.fazenda_id, perfil: linha.perfil, retiros: linha.retiros }
      : { tipo: 'maxima', papel: linha.papel_maxima, regiaoId: linha.regiao_id },
  );
  const situacao = situacaoDaLinha(linha.situacao);
  if (!alvo.success || situacao === undefined) return null;
  const { id, versao, nome, email } = linha;
  return { id, versao, nome, email, alvo: alvo.data, expiraEm: linha.expira_em, situacao };
}

function daLista(linha: LinhaDoConvite): ConviteDaLista | null {
  return linha.situacao === 'pendente' ? naLista(linha) : null;
}

function criarCanalDosConvites(cliente: ClienteSupabase): CanalDosConvites {
  return {
    abrir: (token) =>
      chamar(cliente, { funcao: 'aceitar-convite', corpo: { tipo: 'abrir', token } }, esquemaDoConviteAberto),
    aceitar: (pedido) =>
      chamar(cliente, { funcao: 'aceitar-convite', corpo: { tipo: 'aceitar', ...pedido } }, esquemaDoConviteAceito),
    criar: (pedido) =>
      chamar(cliente, { funcao: 'gerir-convite', corpo: { tipo: 'criar', ...pedido } }, esquemaDoConviteCriado),
    revogar: async (pedido) => {
      const feito = await chamar(
        cliente,
        { funcao: 'gerir-convite', corpo: { tipo: 'revogar', ...pedido } },
        esquemaDoConviteRevogado,
      );
      return feito.ok ? sucesso(null) : feito;
    },
    listarDaFazenda: async (fazendaId) => {
      const { data, error, status } = await cliente
        .from('convite')
        .select(COLUNAS_DO_CONVITE)
        .eq('fazenda_id', fazendaId)
        .eq('situacao', 'pendente')
        .order('criado_em', { ascending: false });
      if (error !== null) return falha(falhaDaConsulta(status));
      return sucesso(data.map(daLista).filter((convite) => convite !== null));
    },
    listarDaMaxima: async () => {
      const { data, error, status } = await cliente
        .from('convite')
        .select(COLUNAS_DO_CONVITE)
        .eq('alvo', 'maxima')
        .order('criado_em', { ascending: false })
        .limit(CONVITES_NA_LISTA + 1);
      if (error !== null) return falha(falhaDaConsulta(status));
      return sucesso(data.map(naLista).filter((convite) => convite !== null));
    },
  };
}

function criarCanalDasPessoasSemEmail(cliente: ClienteSupabase): CanalDasPessoasSemEmail {
  return {
    criar: async ({ fazendaId, nome, nomeDeUsuario, perfil, retiros }) => {
      const usuario = nomeDeUsuario?.trim() ?? '';
      const corpo = {
        fazendaId,
        nome,
        perfil,
        retiros: [...retiros],
        ...(usuario === '' ? {} : { nomeDeUsuario: usuario }),
      };
      const feito = await chamar(cliente, { funcao: 'criar-pessoa-sem-email', corpo }, esquemaDaPessoaSemEmailCriada);
      return feito.ok ? sucesso({ nomeDeUsuario: feito.valor.nomeDeUsuario, codigo: feito.valor.codigo }) : feito;
    },
  };
}

function criarTermo(cliente: ClienteSupabase): TermoDaCentral {
  return {
    lerSituacao: async () => {
      const [termos, aceites] = await Promise.all([
        cliente.from('termo_de_uso').select('versao, publicado_em, resumo, paragrafos').order('versao').limit(100),
        cliente.from('aceite_do_termo').select('versao, aceito_em'),
      ]);
      if (termos.error !== null) return falha(falhaDaConsulta(termos.status));
      if (aceites.error !== null) return falha(falhaDaConsulta(aceites.status));
      const vigente = termos.data.at(-1);
      const termo =
        vigente === undefined
          ? null
          : {
              versao: vigente.versao,
              publicadoEm: vigente.publicado_em,
              resumo: vigente.resumo,
              paragrafos: vigente.paragrafos,
            };
      return sucesso(
        decidirSituacaoDoTermo(
          termo,
          aceites.data.map(({ versao, aceito_em }) => ({ versao, aceitoEm: aceito_em })),
        ),
      );
    },
    aceitar: async (versao) => {
      const { error, status } = await cliente.rpc('aceitar_termo_de_uso', { p_versao: versao });
      return error === null ? sucesso(null) : falha(falhaDaConsulta(status));
    },
  };
}

function falhaDoAuth(erro: unknown): FalhaDeConexao {
  return isAuthRetryableFetchError(erro) ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' };
}

type FalhaDaTrocaDeSenha = Awaited<ReturnType<ContaDaSessao['trocarSenha']>>;

type AutenticacaoDaSenha = {
  readonly exchangeCodeForSession: (codigo: string) => Promise<{ readonly error: unknown }>;
  readonly getSession: () => Promise<{ readonly data: { readonly session: unknown } }>;
  readonly updateUser: (credenciais: { readonly password: string }) => Promise<{ readonly error: unknown }>;
  readonly verifyOtp: (parametros: {
    readonly type: 'recovery';
    readonly token_hash: string;
  }) => Promise<{ readonly error: unknown }>;
};

type CodigosDoLinkDeRecuperacao = {
  readonly codigo: string | undefined;
  readonly tokenHash: string | undefined;
};

export async function trocarSenhaComCodigo(
  autenticacao: AutenticacaoDaSenha,
  senha: string,
  { codigo, tokenHash }: CodigosDoLinkDeRecuperacao,
): Promise<FalhaDaTrocaDeSenha> {
  if (tokenHash !== undefined) {
    const { error } = await autenticacao.verifyOtp({ type: 'recovery', token_hash: tokenHash });
    if (error !== null) {
      return falha(isAuthRetryableFetchError(error) ? falhaDoAuth(error) : { codigo: 'sem_sessao' });
    }
  } else {
    const { data } = await autenticacao.getSession();
    if (data.session === null) {
      if (codigo === undefined) return falha({ codigo: 'sem_sessao' });
      const { error } = await autenticacao.exchangeCodeForSession(codigo);
      if (error !== null) return falha(falhaDoAuth(error));
    }
  }
  const { error } = await autenticacao.updateUser({ password: senha });
  if (error === null) return sucesso(null);
  return isAuthRetryableFetchError(error) ? falha(falhaDoAuth(error)) : falha({ codigo: 'senha_recusada' });
}

function parametroDoLink(nome: string): string | undefined {
  const valor = new URLSearchParams(window.location.search).get(nome)?.trim();
  return valor === undefined || valor.length === 0 ? undefined : valor;
}

function criarConta(cliente: ClienteSupabase): ContaDaSessao {
  return {
    pedirLinkDeNovaSenha: async (email, voltarPara) => {
      const { error } = await cliente.auth.resetPasswordForEmail(email.trim(), { redirectTo: voltarPara });
      return error === null || !isAuthRetryableFetchError(error) ? sucesso(null) : falha(falhaDoAuth(error));
    },
    trocarSenha: (senha) =>
      trocarSenhaComCodigo(cliente.auth, senha, {
        codigo: parametroDoLink('code'),
        tokenHash: parametroDoLink('token_hash'),
      }),
    sairDosOutrosAparelhos: async () => {
      const { error } = await cliente.auth.signOut({ scope: 'others' });
      return error === null ? sucesso(null) : falha(falhaDoAuth(error));
    },
  };
}

export function criarAcessoSupabase(cliente: ClienteSupabase): AdaptadoresDoAcesso {
  return {
    convites: criarCanalDosConvites(cliente),
    pessoasSemEmail: criarCanalDasPessoasSemEmail(cliente),
    termo: criarTermo(cliente),
    conta: criarConta(cliente),
    preferencias: criarPreferenciasDaContaSupabase(cliente),
  };
}
