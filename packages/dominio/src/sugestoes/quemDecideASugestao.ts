import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';

export type ErroDeQuemDecideASugestao =
  { readonly codigo: 'sugestao_so_admin_ou_gerente' } | { readonly codigo: 'sugestao_so_pela_equipe_maxima' };

const PAPEIS_QUE_SUGEREM: ReadonlySet<string> = new Set([
  'consultor_responsavel',
  'consultor_secundario',
  'gestor_regiao',
  'diretoria',
  'diretoria_tecnica',
]);

export function conferirQuemDecideASugestao(
  usuario: UsuarioParaAutorizar,
  fazendaId: string,
): Resultado<null, ErroDeQuemDecideASugestao> {
  const pode = usuario.vinculos.some(
    (vinculo) =>
      vinculo.fazendaId === fazendaId &&
      vinculo.papel === 'usuario_fazenda' &&
      (vinculo.perfil === 'admin' || vinculo.perfil === 'gerente'),
  );
  return pode ? sucesso(null) : falha({ codigo: 'sugestao_so_admin_ou_gerente' });
}

export function conferirQuemSugereACorrecao(
  usuario: UsuarioParaAutorizar,
  fazendaId: string,
): Resultado<null, ErroDeQuemDecideASugestao> {
  const pode = usuario.vinculos.some(
    (vinculo) => vinculo.fazendaId === fazendaId && PAPEIS_QUE_SUGEREM.has(vinculo.papel),
  );
  return pode ? sucesso(null) : falha({ codigo: 'sugestao_so_pela_equipe_maxima' });
}
