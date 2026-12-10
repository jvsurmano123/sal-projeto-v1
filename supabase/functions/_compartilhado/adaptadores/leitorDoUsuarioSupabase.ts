import { excecoesDaLinha } from '@central/contratos';
import {
  ehPapelNaEquipeMaxima,
  ErroInterno,
  excecoesParaAutorizar,
  type PapelDaMaxima,
  type PerfilDaFazenda,
  type UsuarioParaAutorizar,
  type VinculoComAFazenda,
} from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from '../autenticacao.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

type LinhaDoVinculo = { readonly fazenda_id: string; readonly papel_vinculo: string };

type LinhaDoPerfil = {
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

function vinculoDaLinha(linha: LinhaDoVinculo, perfis: ReadonlyArray<LinhaDoPerfil>): VinculoComAFazenda[] {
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
      excecoes: excecoesParaAutorizar(excecoesDaLinha(perfil.excecoes)),
    },
  ];
}

type RespostaDoBanco<Linhas> = { readonly data: Linhas | null; readonly error: { readonly code: string } | null };

function linhasOuDefeito<Linhas>(resposta: RespostaDoBanco<Linhas>): Linhas | null {
  if (resposta.error !== null) throw new ErroInterno(`falha ao ler os vínculos do usuário: ${resposta.error.code}`);
  return resposta.data;
}

export async function lerAutorComAtivo(
  cliente: ClienteDoServidor,
  usuarioId: string,
): Promise<AutorLidoDoBanco | null> {
  const [usuario, vinculos, perfis, equipe] = await Promise.all([
    cliente.from('usuario').select('ativo').eq('id', usuarioId).maybeSingle(),
    cliente.from('vinculo_fazenda').select('fazenda_id, papel_vinculo').eq('usuario_id', usuarioId),
    cliente.from('usuario_fazenda').select('fazenda_id, perfil, retiros, excecoes, ativo').eq('usuario_id', usuarioId),
    cliente.from('equipe_maxima').select('papel').eq('usuario_id', usuarioId).eq('ativo', true),
  ]);
  const lido = linhasOuDefeito(usuario);
  if (lido === null) return null;
  const ativo = lido.ativo;
  const linhasDosVinculos = linhasOuDefeito(vinculos) ?? [];
  const linhasDosPerfis = linhasOuDefeito(perfis) ?? [];
  const visiveis = ativo ? linhasDosPerfis.filter((linha) => linha.ativo) : linhasDosPerfis;
  const vinculosInativos = linhasDosPerfis.filter((linha) => !linha.ativo).map((linha) => linha.fazenda_id);

  return {
    ativo,
    vinculosInativos,
    usuario: {
      id: usuarioId,
      vinculos: linhasDosVinculos.flatMap((linha) => vinculoDaLinha(linha, visiveis)),
      equipeMaxima: ativo
        ? (linhasOuDefeito(equipe) ?? []).map((linha) => linha.papel).filter(ehPapelNaEquipeMaxima)
        : [],
      vinculosInativos,
    },
  };
}

export function criarLeitorDoUsuarioSupabase(cliente: ClienteDoServidor): LeitorDoUsuarioParaAutorizar {
  return async (usuarioId) => {
    const lido = await lerAutorComAtivo(cliente, usuarioId);
    return lido === null || !lido.ativo ? { id: usuarioId, vinculos: [], equipeMaxima: [] } : lido.usuario;
  };
}
