import type { ErroDoPerfil, FalhaDeConexao, PerfilDoCampo } from '@central/aplicacao';
import {
  esquemaDeRegistrarAparelho,
  esquemaDeRespostaDaFuncao,
  esquemaDoAparelhoRegistrado,
  excecoesDaLinha,
} from '@central/contratos';
import {
  ehPapelNaEquipeMaxima,
  excecoesParaAutorizar,
  falha,
  sucesso,
  type PerfilDaFazenda,
  type Resultado,
  type VinculoComAFazenda,
} from '@central/dominio';
import { FunctionsFetchError } from '@supabase/supabase-js';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';
import { falhaDaConsulta } from '../supabase/respostaDaLeitura.ts';

const PERFIS: ReadonlyArray<PerfilDaFazenda> = ['admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura'];
const PAPEIS = [
  'dono_cliente',
  'consultor_responsavel',
  'consultor_secundario',
  'gestor_regiao',
  'diretoria',
  'diretoria_tecnica',
] as const;

type LinhaDoVinculo = { readonly fazenda_id: string; readonly papel_vinculo: string };
type LinhaDoPerfil = {
  readonly fazenda_id: string;
  readonly perfil: string;
  readonly retiros: ReadonlyArray<string>;
  readonly excecoes: unknown;
};

function ehPerfil(perfil: string): perfil is PerfilDaFazenda {
  return PERFIS.some((conhecido) => conhecido === perfil);
}

function ehPapel(papel: string): papel is (typeof PAPEIS)[number] {
  return PAPEIS.some((conhecido) => conhecido === papel);
}

export function vinculosDasLinhas(
  vinculos: ReadonlyArray<LinhaDoVinculo>,
  perfis: ReadonlyArray<LinhaDoPerfil>,
): ReadonlyArray<VinculoComAFazenda> {
  return vinculos.flatMap(({ fazenda_id: fazendaId, papel_vinculo: papel }): VinculoComAFazenda[] => {
    if (papel !== 'usuario_fazenda') return ehPapel(papel) ? [{ papel, fazendaId }] : [];
    const linha = perfis.find((perfil) => perfil.fazenda_id === fazendaId);
    if (linha === undefined || !ehPerfil(linha.perfil)) return [];
    return [
      {
        papel: 'usuario_fazenda',
        fazendaId,
        perfil: linha.perfil,
        retiros: linha.retiros,
        excecoes: excecoesParaAutorizar(excecoesDaLinha(linha.excecoes)),
      },
    ];
  });
}

type UsuarioDaSessao = { readonly id: string; readonly email?: string | undefined };

async function lerUsuarioDaSessao(cliente: ClienteSupabase): Promise<Resultado<UsuarioDaSessao, ErroDoPerfil>> {
  const sessao = await cliente.auth.getSession();
  if (sessao.error !== null) return falha({ codigo: 'sem_conexao' });
  const usuario = sessao.data.session?.user;
  return usuario === undefined ? falha({ codigo: 'sem_sessao' }) : sucesso(usuario);
}

async function lerNomesDasFazendas(cliente: ClienteSupabase, ids: ReadonlyArray<string>) {
  if (ids.length === 0) return { data: [], error: null, status: 200 };
  return cliente.from('fazenda').select('id, nome').in('id', ids);
}

async function lerAcessosDoUsuario(cliente: ClienteSupabase, usuarioId: string) {
  return Promise.all([
    cliente.from('vinculo_fazenda').select('fazenda_id, papel_vinculo').eq('usuario_id', usuarioId),
    cliente
      .from('usuario_fazenda')
      .select('fazenda_id, perfil, retiros, excecoes')
      .eq('usuario_id', usuarioId)
      .eq('ativo', true),
    cliente.from('equipe_maxima').select('papel').eq('usuario_id', usuarioId).eq('ativo', true),
    cliente.from('usuario').select('nome').eq('id', usuarioId).maybeSingle(),
  ]);
}

export async function lerPerfilDoCampo(
  cliente: ClienteSupabase,
  agora: () => Date,
): Promise<Resultado<PerfilDoCampo, ErroDoPerfil>> {
  const lido = await lerUsuarioDaSessao(cliente);
  if (!lido.ok) return lido;
  const usuario = lido.valor;
  const [vinculos, perfis, equipe, cadastro] = await lerAcessosDoUsuario(cliente, usuario.id);
  const comErro = [vinculos, perfis, equipe, cadastro].find((resposta) => resposta.error !== null);
  if (comErro !== undefined) return falha(falhaDaConsulta(comErro.status));
  if (cadastro.data === null) return falha({ codigo: 'falha_no_servidor' });
  const vinculosLidos = vinculosDasLinhas(vinculos.data ?? [], perfis.data ?? []);
  const fazendas = await lerNomesDasFazendas(cliente, [...new Set(vinculosLidos.map(({ fazendaId }) => fazendaId))]);
  if (fazendas.error !== null) return falha(falhaDaConsulta(fazendas.status));
  return sucesso({
    usuarioId: usuario.id,
    email: usuario.email ?? '',
    nome: cadastro.data.nome,
    usuario: {
      id: usuario.id,
      vinculos: vinculosLidos,
      equipeMaxima: (equipe.data ?? []).map(({ papel }) => papel).filter(ehPapelNaEquipeMaxima),
    },
    fazendas: fazendas.data.map(({ id, nome }) => ({ id, nome })),
    guardadoEm: agora().toISOString(),
  });
}

export async function registrarAparelhoNaCentral(
  cliente: ClienteSupabase,
  aparelhoId: string,
  segredo: string,
): Promise<Resultado<null, FalhaDeConexao>> {
  const corpo = esquemaDeRegistrarAparelho.safeParse({ aparelhoId, segredoDoAparelho: segredo });
  if (!corpo.success) return falha({ codigo: 'falha_no_servidor' });
  const chamada = await cliente.functions.invoke<unknown>('registrar-aparelho', { body: corpo.data });
  if (chamada.error !== null) {
    return falha(
      chamada.error instanceof FunctionsFetchError ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' },
    );
  }
  const lida = esquemaDeRespostaDaFuncao(esquemaDoAparelhoRegistrado).safeParse(chamada.data);
  if (!lida.success || !lida.data.ok) return falha({ codigo: 'falha_no_servidor' });
  return sucesso(null);
}
