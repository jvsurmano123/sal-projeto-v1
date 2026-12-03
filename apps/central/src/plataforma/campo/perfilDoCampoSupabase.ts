import type { ErroDoPerfil, PerfilDoCampo } from '@central/aplicacao';
import {
  ehPapelNaEquipeMaxima,
  falha,
  sucesso,
  type PerfilDaFazenda,
  type Resultado,
  type VinculoComAFazenda,
} from '@central/dominio';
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
type LinhaDoPerfil = { readonly fazenda_id: string; readonly perfil: string; readonly retiros: ReadonlyArray<string> };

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
    return [{ papel: 'usuario_fazenda', fazendaId, perfil: linha.perfil, retiros: linha.retiros }];
  });
}

export async function lerPerfilDoCampo(
  cliente: ClienteSupabase,
  agora: () => Date,
): Promise<Resultado<PerfilDoCampo, ErroDoPerfil>> {
  const sessao = await cliente.auth.getSession();
  if (sessao.error !== null) return falha({ codigo: 'sem_conexao' });
  const usuario = sessao.data.session?.user;
  if (usuario === undefined) return falha({ codigo: 'sem_sessao' });
  const [vinculos, perfis, equipe] = await Promise.all([
    cliente.from('vinculo_fazenda').select('fazenda_id, papel_vinculo').eq('usuario_id', usuario.id),
    cliente.from('usuario_fazenda').select('fazenda_id, perfil, retiros').eq('usuario_id', usuario.id).eq('ativo', true),
    cliente.from('equipe_maxima').select('papel').eq('usuario_id', usuario.id).eq('ativo', true),
  ]);
  const comErro = [vinculos, perfis, equipe].find((resposta) => resposta.error !== null);
  if (comErro !== undefined) return falha(falhaDaConsulta(comErro.status));
  const vinculosLidos = vinculosDasLinhas(vinculos.data ?? [], perfis.data ?? []);
  const ids = [...new Set(vinculosLidos.map(({ fazendaId }) => fazendaId))];
  const fazendas = ids.length === 0 ? { data: [], error: null, status: 200 } : await cliente.from('fazenda').select('id, nome').in('id', ids);
  if (fazendas.error !== null) return falha(falhaDaConsulta(fazendas.status));
  return sucesso({
    usuarioId: usuario.id,
    email: usuario.email ?? '',
    usuario: {
      id: usuario.id,
      vinculos: vinculosLidos,
      equipeMaxima: (equipe.data ?? []).map(({ papel }) => papel).filter(ehPapelNaEquipeMaxima),
    },
    fazendas: (fazendas.data ?? []).map(({ id, nome }) => ({ id, nome })),
    guardadoEm: agora().toISOString(),
  });
}
