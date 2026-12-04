import type { LancamentoDoCampo, UsuarioParaAutorizar } from '@central/dominio';

export function ehCompraVendaOuAbate(tipo: LancamentoDoCampo['tipo']): boolean {
  return tipo === 'compra' || tipo === 'venda' || tipo === 'abate';
}

export function ehGerenteDaFazenda(usuario: UsuarioParaAutorizar, fazendaId: string): boolean {
  return usuario.vinculos.some(
    (vinculo) => vinculo.fazendaId === fazendaId && vinculo.papel === 'usuario_fazenda' && vinculo.perfil === 'gerente',
  );
}

export function podeResolverRevisao(usuario: UsuarioParaAutorizar, fazendaId: string): boolean {
  return usuario.vinculos.some((vinculo) => {
    if (vinculo.fazendaId !== fazendaId) return false;
    if (vinculo.papel === 'usuario_fazenda') return vinculo.perfil === 'admin';
    return vinculo.papel === 'consultor_responsavel' || vinculo.papel === 'consultor_secundario';
  });
}
