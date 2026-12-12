import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { exigirPapel, type RecusaDoComando } from '../gestao/registro.ts';

export const PERFIL_DO_ADMIN_DA_FAZENDA = 'admin' as const;

export const QUEM_CRIA_ADMIN_DA_FAZENDA = ['admin', 'dono_cliente', 'consultor_responsavel', 'diretoria'] as const;

export function podeCriarAdminDaFazenda(
  autor: UsuarioParaAutorizar,
  fazendaId: string,
): Resultado<null, RecusaDoComando> {
  if (autor.equipeMaxima.includes('diretoria')) return sucesso(null);
  const permitido = exigirPapel(autor, fazendaId, QUEM_CRIA_ADMIN_DA_FAZENDA);
  return permitido.ok ? sucesso(null) : permitido;
}
