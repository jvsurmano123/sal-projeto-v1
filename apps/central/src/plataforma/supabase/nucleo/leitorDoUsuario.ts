import {
  ehPapelNaEquipeMaxima,
  excecoesParaAutorizar,
  falha,
  sucesso,
  type PapelDaMaxima,
  type PerfilDaFazenda,
  type VinculoComAFazenda,
} from '@central/dominio';
import { excecoesDaLinha } from '@central/contratos';
import type { LeitorDeVinculosNaFazenda, LeitorDoUsuarioParaAutorizar } from '@central/aplicacao';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';

type LinhaDoVinculo = { readonly fazenda_id: string; readonly papel_vinculo: string };

type LinhaDoPerfil = {
  readonly fazenda_id: string;
  readonly perfil: string;
  readonly retiros: ReadonlyArray<string>;
  readonly excecoes: unknown;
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

export function criarLeitorDoUsuarioSupabase(
  cliente: ClienteSupabase,
): LeitorDoUsuarioParaAutorizar & LeitorDeVinculosNaFazenda {
  const lerUsuario: LeitorDoUsuarioParaAutorizar['lerUsuario'] = async (usuarioId) => {
    const [usuario, vinculos, perfis, equipe] = await Promise.all([
      cliente.from('usuario').select('ativo').eq('id', usuarioId).maybeSingle(),
      cliente.from('vinculo_fazenda').select('fazenda_id, papel_vinculo').eq('usuario_id', usuarioId),
      cliente
        .from('usuario_fazenda')
        .select('fazenda_id, perfil, retiros, excecoes')
        .eq('usuario_id', usuarioId)
        .eq('ativo', true),
      cliente.from('equipe_maxima').select('papel').eq('usuario_id', usuarioId).eq('ativo', true),
    ]);
    if (usuario.error !== null) return falha(falhaDaConsulta(usuario.status));
    if (vinculos.error !== null) return falha(falhaDaConsulta(vinculos.status));
    if (perfis.error !== null) return falha(falhaDaConsulta(perfis.status));
    if (equipe.error !== null) return falha(falhaDaConsulta(equipe.status));
    if (usuario.data?.ativo !== true) return sucesso({ id: usuarioId, vinculos: [], equipeMaxima: [] });
    return sucesso({
      id: usuarioId,
      vinculos: vinculos.data.flatMap((linha) => vinculoDaLinha(linha, perfis.data)),
      equipeMaxima: equipe.data.map(({ papel }) => papel).filter(ehPapelNaEquipeMaxima),
    });
  };
  return { lerUsuario, lerUsuarioNaFazenda: lerUsuario };
}
