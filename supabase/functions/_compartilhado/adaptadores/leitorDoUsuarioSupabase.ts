import { excecoesDaLinha } from '@central/contratos';
import {
  ehPapelNaEquipeMaxima,
  ErroInterno,
  excecoesParaAutorizar,
  excecoesQueValem,
  type PapelDaMaxima,
  type PerfilDaFazenda,
  type UsuarioParaAutorizar,
  type VinculoComAFazenda,
} from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from '../autenticacao.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

type LinhaDoVinculo = {
  readonly fazenda_id: string;
  readonly papel_vinculo: string;
  readonly fazenda?: { readonly cliente_id: string } | null;
};

type LinhaDoPerfil = {
  readonly id: string;
  readonly fazenda_id: string;
  readonly perfil: string;
  readonly retiros: ReadonlyArray<string>;
  readonly excecoes: unknown;
  readonly ativo: boolean;
};

export type AutorLidoDoBanco = {
  readonly usuario: UsuarioParaAutorizar;
  readonly ativo: boolean;
  readonly vinculosInativos: ReadonlyArray<string>;
  readonly vinculosInativosEm: Readonly<Record<string, string>>;
};

const PAPEIS_DO_VINCULO = [
  'dono_cliente',
  'consultor_responsavel',
  'consultor_secundario',
  'gestor_regiao',
  'diretoria',
  'diretoria_tecnica',
] as const satisfies ReadonlyArray<'dono_cliente' | PapelDaMaxima>;

const PERFIS_DA_FAZENDA = [
  'admin',
  'gerente',
  'capataz',
  'vaqueiro',
  'suplementador',
  'leitura',
] as const satisfies ReadonlyArray<PerfilDaFazenda>;

function ehPapelDoVinculo(papel: string): papel is (typeof PAPEIS_DO_VINCULO)[number] {
  return PAPEIS_DO_VINCULO.some((conhecido) => conhecido === papel);
}

function ehPerfilDaFazenda(perfil: string): perfil is PerfilDaFazenda {
  return PERFIS_DA_FAZENDA.some((conhecido) => conhecido === perfil);
}

function vinculoDaLinha(
  linha: LinhaDoVinculo,
  perfis: ReadonlyArray<LinhaDoPerfil>,
  clientesDoSocio: ReadonlyArray<string>,
): VinculoComAFazenda[] {
  const fazendaId = linha.fazenda_id;
  if (linha.papel_vinculo !== 'usuario_fazenda') {
    return ehPapelDoVinculo(linha.papel_vinculo) ? [{ papel: linha.papel_vinculo, fazendaId }] : [];
  }
  const perfil = perfis.find((linhaDoPerfil) => linhaDoPerfil.fazenda_id === fazendaId);
  if (perfil === undefined || !ehPerfilDaFazenda(perfil.perfil)) return [];
  return [
    {
      papel: 'usuario_fazenda',
      fazendaId,
      perfil: perfil.perfil,
      retiros: perfil.retiros,
      excecoes: excecoesParaAutorizar(
        excecoesQueValem(
          excecoesDaLinha(perfil.excecoes),
          clientesDoSocio.some((clienteId) => clienteId === linha.fazenda?.cliente_id) ? 'socio' : 'nao_socio',
        ),
      ),
    },
  ];
}

type RespostaDoBanco<Linhas> = { readonly data: Linhas | null; readonly error: { readonly code: string } | null };

function linhasOuDefeito<Linhas>(resposta: RespostaDoBanco<Linhas>): Linhas | null {
  if (resposta.error !== null) throw new ErroInterno(`falha ao ler os vínculos do usuário: ${resposta.error.code}`);
  return resposta.data;
}

async function desativacoesDosPerfis(
  cliente: ClienteDoServidor,
  perfis: ReadonlyArray<LinhaDoPerfil>,
): Promise<Readonly<Record<string, string>>> {
  if (perfis.length === 0) return {};
  const resposta = await cliente
    .from('auditoria')
    .select('registro_id, em, depois')
    .eq('tabela', 'usuario_fazenda')
    .in(
      'registro_id',
      perfis.map((perfil) => perfil.id),
    )
    .order('em', { ascending: true });
  const linhas = linhasOuDefeito(resposta) ?? [];
  const porPerfil = new Map(perfis.map((perfil) => [perfil.id, perfil.fazenda_id]));
  const desativacoes: Record<string, string> = {};
  for (const linha of linhas) {
    const depois = linha.depois;
    if (typeof depois !== 'object' || depois === null || Reflect.get(depois, 'ativo') !== false) continue;
    const fazendaId = porPerfil.get(linha.registro_id);
    if (fazendaId !== undefined) desativacoes[fazendaId] = linha.em;
  }
  return desativacoes;
}

function montarUsuarioLido(fonte: {
  readonly usuarioId: string;
  readonly situacao: 'ativo' | 'inativo';
  readonly linhasDosVinculos: ReadonlyArray<LinhaDoVinculo>;
  readonly linhasDosPerfis: ReadonlyArray<LinhaDoPerfil>;
  readonly clientesDoSocio: ReadonlyArray<string>;
  readonly equipe: ReadonlyArray<{ readonly papel: string }>;
  readonly vinculosInativos: ReadonlyArray<string>;
  readonly vinculosInativosEm: Readonly<Record<string, string>>;
}): UsuarioParaAutorizar {
  const visiveis =
    fonte.situacao === 'ativo' ? fonte.linhasDosPerfis.filter((linha) => linha.ativo) : fonte.linhasDosPerfis;
  return {
    id: fonte.usuarioId,
    vinculos: fonte.linhasDosVinculos.flatMap((linha) => vinculoDaLinha(linha, visiveis, fonte.clientesDoSocio)),
    equipeMaxima:
      fonte.situacao === 'ativo' ? fonte.equipe.map((linha) => linha.papel).filter(ehPapelNaEquipeMaxima) : [],
    vinculosInativos: fonte.vinculosInativos,
    vinculosInativosEm: fonte.vinculosInativosEm,
  };
}

async function consultasDoAutor(cliente: ClienteDoServidor, usuarioId: string) {
  const [usuario, vinculos, perfis, equipe, socios] = await Promise.all([
    cliente.from('usuario').select('ativo').eq('id', usuarioId).maybeSingle(),
    cliente
      .from('vinculo_fazenda')
      .select('fazenda_id, papel_vinculo, fazenda(cliente_id)')
      .eq('usuario_id', usuarioId),
    cliente
      .from('usuario_fazenda')
      .select('id, fazenda_id, perfil, retiros, excecoes, ativo')
      .eq('usuario_id', usuarioId),
    cliente.from('equipe_maxima').select('papel').eq('usuario_id', usuarioId).eq('ativo', true),
    cliente.from('socio_do_cliente').select('cliente_id').eq('usuario_id', usuarioId),
  ]);
  return { usuario, vinculos, perfis, equipe, socios };
}

export async function lerAutorComAtivo(
  cliente: ClienteDoServidor,
  usuarioId: string,
): Promise<AutorLidoDoBanco | null> {
  const respostas = await consultasDoAutor(cliente, usuarioId);
  const lido = linhasOuDefeito(respostas.usuario);
  if (lido === null) return null;
  const linhasDosVinculos = linhasOuDefeito(respostas.vinculos) ?? [];
  const linhasDosPerfis = linhasOuDefeito(respostas.perfis) ?? [];
  const vinculosInativos = linhasDosPerfis.filter((linha) => !linha.ativo).map((linha) => linha.fazenda_id);
  const vinculosInativosEm = await desativacoesDosPerfis(
    cliente,
    linhasDosPerfis.filter((linha) => !linha.ativo),
  );
  return {
    ativo: lido.ativo,
    vinculosInativos,
    vinculosInativosEm,
    usuario: montarUsuarioLido({
      usuarioId,
      situacao: lido.ativo ? 'ativo' : 'inativo',
      linhasDosVinculos,
      linhasDosPerfis,
      clientesDoSocio: (linhasOuDefeito(respostas.socios) ?? []).map((linha) => linha.cliente_id),
      equipe: linhasOuDefeito(respostas.equipe) ?? [],
      vinculosInativos,
      vinculosInativosEm,
    }),
  };
}

export function criarLeitorDoUsuarioSupabase(cliente: ClienteDoServidor): LeitorDoUsuarioParaAutorizar {
  return async (usuarioId) => {
    const lido = await lerAutorComAtivo(cliente, usuarioId);
    return lido === null || !lido.ativo ? { id: usuarioId, vinculos: [], equipeMaxima: [] } : lido.usuario;
  };
}
