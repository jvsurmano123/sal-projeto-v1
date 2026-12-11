import type { CenarioDoContratoDasFormulas } from '@central/aplicacao/testes';
import type { ClienteDoContrato } from './repositorioDasFormulasSupabase.ids.ts';
import {
  CNPJ_DO_CONTRATO,
  SENHA_DO_CONTRATO,
  emailDoContrato,
  exigir,
  novoIdDoContrato,
} from './repositorioDasFormulasSupabase.ids.ts';
import { criarSuplementoDoPan } from './repositorioDasFormulasSupabase.panDoContrato.ts';

export type FixturesDoContratoDasFormulas = CenarioDoContratoDasFormulas & { readonly consultorId: string };

async function criarConsultor(cliente: ClienteDoContrato): Promise<string> {
  const email = emailDoContrato('formula-contrato');
  const { data, error } = await cliente.auth.admin.createUser({
    email,
    password: SENHA_DO_CONTRATO,
    email_confirm: true,
  });
  exigir(error);
  if (data.user === null) throw new Error('Contrato das fórmulas: a conta não voltou');
  const { error: erroDoUsuario } = await cliente
    .from('usuario')
    .insert({ id: data.user.id, nome: 'Consultor do contrato', email, tipo: 'maxima', ativo: true });
  exigir(erroDoUsuario);
  return data.user.id;
}

async function criarClienteEFazenda(cliente: ClienteDoContrato): Promise<string> {
  const clienteId = novoIdDoContrato();
  const fazendaId = novoIdDoContrato();
  const { error: erroDoCliente } = await cliente.from('cliente').insert({
    id: clienteId,
    nome: 'Cliente do contrato das fórmulas',
    cpf_cnpj: CNPJ_DO_CONTRATO,
    tipo_pessoa: 'juridica',
  });
  exigir(erroDoCliente);
  const { error: erroDaFazenda } = await cliente.from('fazenda').insert({
    id: fazendaId,
    cliente_id: clienteId,
    nome: 'Fazenda do contrato das fórmulas',
    municipio: 'Cáceres',
    uf: 'MT',
    fuso: 'America/Cuiaba',
  });
  exigir(erroDaFazenda);
  return fazendaId;
}

async function criarCadastro(cliente: ClienteDoContrato, consultorId: string): Promise<string> {
  const fazendaId = await criarClienteEFazenda(cliente);
  const { error } = await cliente.from('vinculo_fazenda').insert({
    id: novoIdDoContrato(),
    usuario_id: consultorId,
    fazenda_id: fazendaId,
    papel_vinculo: 'consultor_responsavel',
    origem: 'atribuicao_cliente',
  });
  exigir(error);
  return fazendaId;
}

async function criarInsumos(cliente: ClienteDoContrato, fazendaId: string): Promise<ReadonlyArray<string>> {
  const nucleo = novoIdDoContrato();
  const sal = novoIdDoContrato();
  const { error } = await cliente.from('insumo_fazenda').insert([
    { id: nucleo, fazenda_id: fazendaId, nome: 'Núcleo Recria do contrato', tipo: 'nucleo' },
    { id: sal, fazenda_id: fazendaId, nome: 'Sal comum do contrato', tipo: 'ingrediente' },
  ]);
  exigir(error);
  return [nucleo, sal];
}

async function criarCocho(cliente: ClienteDoContrato, fazendaId: string): Promise<string> {
  const retiroId = novoIdDoContrato();
  const pastoId = novoIdDoContrato();
  const { error: erroDoRetiro } = await cliente
    .from('retiro')
    .insert({ id: retiroId, fazenda_id: fazendaId, nome: 'Retiro do contrato' });
  exigir(erroDoRetiro);
  const { error: erroDoPasto } = await cliente.from('pasto').insert({
    id: pastoId,
    fazenda_id: fazendaId,
    retiro_id: retiroId,
    nome: 'Pasto do contrato',
    area_oficial_ha: 48.5,
  });
  exigir(erroDoPasto);
  const { error: erroDoCocho } = await cliente
    .from('cocho')
    .insert({ id: novoIdDoContrato(), fazenda_id: fazendaId, pasto_id: pastoId, nome: 'Cocho do contrato' });
  exigir(erroDoCocho);
  return pastoId;
}

async function criarEventoDoLote(
  cliente: ClienteDoContrato,
  lote: { readonly fazendaId: string; readonly autorId: string },
): Promise<string> {
  const eventoId = novoIdDoContrato();
  const { error } = await cliente.from('evento').insert({
    id: eventoId,
    fazenda_id: lote.fazendaId,
    tipo: 'lote_criado',
    dia_fato: '2026-11-20',
    registrado_em: '2026-11-20T12:00:00.000Z',
    autor_id: lote.autorId,
    origem: 'migracao',
    payload: {},
    payload_versao: 1,
    situacao: 'aceito',
    regra_versao: '1.0.0',
  });
  exigir(error);
  return eventoId;
}

async function criarLotes(
  cliente: ClienteDoContrato,
  lote: { readonly fazendaId: string; readonly autorId: string; readonly localId: string },
): Promise<ReadonlyArray<string>> {
  const eventoId = await criarEventoDoLote(cliente, lote);
  const primeiro = novoIdDoContrato();
  const segundo = novoIdDoContrato();
  const base = {
    fazenda_id: lote.fazendaId,
    local_tipo: 'pasto',
    local_id: lote.localId,
    criado_por_evento_id: eventoId,
  };
  const { error } = await cliente.from('lote').insert([
    { ...base, id: primeiro, codigo: 'L-0001', nome: 'Garrotes do contrato' },
    { ...base, id: segundo, codigo: 'L-0002', nome: 'Novilhas do contrato' },
  ]);
  exigir(error);
  return [primeiro, segundo];
}

export async function criarFixturesDoContratoDasFormulas(
  cliente: ClienteDoContrato,
): Promise<FixturesDoContratoDasFormulas> {
  const consultorId = await criarConsultor(cliente);
  const fazendaId = await criarCadastro(cliente, consultorId);
  const insumoIds = await criarInsumos(cliente, fazendaId);
  const pastoId = await criarCocho(cliente, fazendaId);
  const loteIds = await criarLotes(cliente, { fazendaId, autorId: consultorId, localId: pastoId });
  const insumoDoPan = insumoIds[0];
  const primeiroLote = loteIds[0];
  const segundoLote = loteIds[1];
  if (insumoDoPan === undefined || primeiroLote === undefined || segundoLote === undefined) {
    throw new Error('Contrato das fórmulas: as fixtures não ficaram completas');
  }
  const origemDoPan = { fazendaId, autorId: consultorId, insumoId: insumoDoPan };
  const suplementoUsadoEmPan = await criarSuplementoDoPan(cliente, origemDoPan);
  return {
    consultorId,
    fazendaId,
    insumoIds,
    loteIds: [primeiroLote],
    loteIdsNovos: [segundoLote],
    suplementoUsadoEmPan,
  };
}
