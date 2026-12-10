import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { criarCadastro, criarEvento, criarPerfilNaFazenda, criarUsuario } from './motorDeDerivadosSupabase.fixtures.ts';

export const PAGINA_CURTA = {
  cliente: 'b9a00000-0000-4000-8000-000000000001',
  fazenda: 'b9a10000-0000-4000-8000-000000000001',
  eventoValido: 'b9a20000-0000-4000-8000-000000000001',
  perfil: 'b9a30000-0000-4000-8000-000000000001',
} as const;

function visitasDaPaginaCurta(autorId: string) {
  return Array.from({ length: 1001 }, (_, indice) => ({
    id: `b9a40000-0000-4000-8000-${String(indice + 1).padStart(12, '0')}`,
    fazenda_id: PAGINA_CURTA.fazenda,
    tipo: 'visita_aberta',
    dia_fato: '2026-12-08',
    registrado_em: '2026-12-08T12:00:00.000Z',
    sincronizado_em: '2026-12-08T12:00:00.000Z',
    autor_id: autorId,
    origem: 'app_campo',
    payload: {},
    payload_versao: 1,
    situacao: 'aceito',
    regra_versao: 'contrato',
  }));
}

async function criarEventoValidoDaPaginaCurta(cliente: ClienteDoServidor, autorId: string): Promise<void> {
  await criarEvento(cliente, {
    id: PAGINA_CURTA.eventoValido,
    fazendaId: PAGINA_CURTA.fazenda,
    autorId,
    tipo: 'distribuicao',
    situacao: 'aceito',
    diaFato: '2026-11-01',
    registradoEm: '2026-11-01T12:00:00.000Z',
    sincronizadoEm: '2026-11-01T12:00:00.000Z',
    origem: 'app_campo',
  });
}

export async function criarFazendaDaPaginaCurta(cliente: ClienteDoServidor): Promise<void> {
  await criarCadastro(cliente, {
    cliente: PAGINA_CURTA.cliente,
    fazenda: PAGINA_CURTA.fazenda,
    cpf: '10000000031',
    nome: 'Fazenda da página curta',
  });
  const autor = await criarUsuario(cliente, { email: 'pagina-curta@contrato.teste', nome: 'Autor da página curta' });
  await criarPerfilNaFazenda(cliente, {
    id: PAGINA_CURTA.perfil,
    usuarioId: autor,
    fazendaId: PAGINA_CURTA.fazenda,
  });
  const maxima = await criarUsuario(cliente, {
    email: 'pagina-curta-maxima@contrato.teste',
    nome: 'Visita da Máxima',
    tipo: 'maxima',
  });
  const visitas = visitasDaPaginaCurta(maxima);
  const { error } = await cliente.from('evento').insert(visitas);
  if (error !== null) throw new Error(`Contrato do motor: ${error.message}`);
  await criarEventoValidoDaPaginaCurta(cliente, autor);
}
