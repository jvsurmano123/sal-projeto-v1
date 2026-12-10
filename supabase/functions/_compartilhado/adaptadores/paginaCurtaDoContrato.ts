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

export const PAGINA_CURTA_INVALIDOS = {
  cliente: 'b9b00000-0000-4000-8000-000000000001',
  fazenda: 'b9b10000-0000-4000-8000-000000000001',
  eventoValido: 'b9b20000-0000-4000-8000-000000000001',
  perfil: 'b9b30000-0000-4000-8000-000000000001',
} as const;

export const PAGINA_CURTA_NADA_CONTA = {
  cliente: 'b9c00000-0000-4000-8000-000000000001',
  fazenda: 'b9c10000-0000-4000-8000-000000000001',
} as const;

function eventosQuePassamNoFiltro(fazendaId: string, autorId: string, prefixo: string) {
  return Array.from({ length: 30 }, (_, indice) => ({
    id: `${prefixo}-0000-4000-8000-${String(indice + 1).padStart(12, '0')}`,
    fazenda_id: fazendaId,
    tipo: 'distribuicao',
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

async function criarEventoValidoDaPaginaCurtaInvalida(cliente: ClienteDoServidor, autorId: string): Promise<void> {
  await criarEvento(cliente, {
    id: PAGINA_CURTA_INVALIDOS.eventoValido,
    fazendaId: PAGINA_CURTA_INVALIDOS.fazenda,
    autorId,
    tipo: 'distribuicao',
    situacao: 'aceito',
    diaFato: '2026-11-01',
    registradoEm: '2026-11-01T12:00:00.000Z',
    sincronizadoEm: '2026-11-01T12:00:00.000Z',
    origem: 'app_campo',
  });
}

export async function criarFazendaDaPaginaCurtaInvalida(cliente: ClienteDoServidor): Promise<void> {
  await criarCadastro(cliente, {
    cliente: PAGINA_CURTA_INVALIDOS.cliente,
    fazenda: PAGINA_CURTA_INVALIDOS.fazenda,
    cpf: '10000000032',
    nome: 'Fazenda da página curta inválida',
  });
  const semVinculo = await criarUsuario(cliente, {
    email: 'pagina-curta-sem-vinculo@contrato.teste',
    nome: 'Autor sem vínculo',
  });
  const autor = await criarUsuario(cliente, { email: 'pagina-curta-valido@contrato.teste', nome: 'Autor válido' });
  await criarPerfilNaFazenda(cliente, {
    id: PAGINA_CURTA_INVALIDOS.perfil,
    usuarioId: autor,
    fazendaId: PAGINA_CURTA_INVALIDOS.fazenda,
  });
  const { error } = await cliente
    .from('evento')
    .insert(eventosQuePassamNoFiltro(PAGINA_CURTA_INVALIDOS.fazenda, semVinculo, 'b9b40000'));
  if (error !== null) throw new Error(`Contrato do motor: ${error.message}`);
  await criarEventoValidoDaPaginaCurtaInvalida(cliente, autor);
}

export async function criarFazendaDaPaginaCurtaSemContar(cliente: ClienteDoServidor): Promise<void> {
  await criarCadastro(cliente, {
    cliente: PAGINA_CURTA_NADA_CONTA.cliente,
    fazenda: PAGINA_CURTA_NADA_CONTA.fazenda,
    cpf: '10000000033',
    nome: 'Fazenda sem lançamento que conta',
  });
  const semVinculo = await criarUsuario(cliente, {
    email: 'pagina-curta-nada-conta@contrato.teste',
    nome: 'Autor sem vínculo da página cheia',
  });
  const { error } = await cliente
    .from('evento')
    .insert(eventosQuePassamNoFiltro(PAGINA_CURTA_NADA_CONTA.fazenda, semVinculo, 'b9c40000'));
  if (error !== null) throw new Error(`Contrato do motor: ${error.message}`);
}
