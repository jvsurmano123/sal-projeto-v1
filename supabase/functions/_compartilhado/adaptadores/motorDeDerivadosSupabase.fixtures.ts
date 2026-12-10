import { criarDiaDaFazenda, criarFuso, paraInstante, type DiaDaFazenda, type Instante } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

export const PREFIXO = 'motor-contrato';
function senhaAleatoria(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const SENHA = senhaAleatoria();

export const CONTRATO = {
  cliente: 'b9960000-0000-4000-8000-000000000001',
  fazenda: 'b9970000-0000-4000-8000-000000000001',
  eventoUltimo: 'b9980000-0000-4000-8000-000000000001',
  eventoPendente: 'b9980000-0000-4000-8000-000000000002',
  eventoRespondido: 'b9980000-0000-4000-8000-000000000003',
  acaoAberta: 'b9990000-0000-4000-8000-000000000001',
  acaoFechada: 'b9990000-0000-4000-8000-000000000002',
  alertaAberto: 'b99a0000-0000-4000-8000-000000000001',
  alertaTratado: 'b99a0000-0000-4000-8000-000000000002',
  alertaFechado: 'b99a0000-0000-4000-8000-000000000003',
  resposta: 'b99b0000-0000-4000-8000-000000000001',
  vinculo: 'b99d0000-0000-4000-8000-000000000001',
} as const;

export const MOTOR = {
  cliente: 'b9960000-0000-4000-8000-000000000002',
  fazenda: 'b9970000-0000-4000-8000-000000000002',
  eventoUltimo: 'b9980000-0000-4000-8000-000000000011',
  eventoPendente: 'b9980000-0000-4000-8000-000000000012',
  acaoAberta: 'b9990000-0000-4000-8000-000000000011',
  vinculo: 'b99d0000-0000-4000-8000-000000000002',
} as const;

export const REGISTRADO_ULTIMO = '2026-12-01T12:00:00.000Z';
export const SINCRONIZADO_PENDENTE = '2026-12-07T12:00:00.000Z';
export const AGORA_DO_MOTOR = '2026-12-09T16:00:00.000Z';

export function exigir(erro: { readonly message: string } | null): void {
  if (erro !== null) throw new Error(`Contrato do motor: ${erro.message}`);
}

export function instante(iso: string): Instante {
  return paraInstante(Date.parse(iso));
}

export function dia(iso: string): DiaDaFazenda {
  const lido = criarDiaDaFazenda(iso);
  if (!lido.ok) throw new Error(`data do contrato inválida: ${iso}`);
  return lido.valor;
}

export function fuso() {
  const lido = criarFuso('America/Cuiaba');
  if (!lido.ok) throw new Error('fuso do contrato inválido');
  return lido.valor;
}

let contadorDePerfis = 0;

function idDoPerfilNaFazenda(): string {
  contadorDePerfis += 1;
  return `b9f30000-0000-4000-8000-${String(contadorDePerfis).padStart(12, '0')}`;
}

export async function criarUsuario(
  cliente: ClienteDoServidor,
  conta: { readonly email: string; readonly nome: string; readonly tipo?: 'fazenda' | 'maxima' },
): Promise<string> {
  const { data, error } = await cliente.auth.admin.createUser({
    email: conta.email,
    password: SENHA,
    email_confirm: true,
  });
  exigir(error);
  if (data.user === null) throw new Error('Contrato do motor: a conta não voltou');
  const { error: erroDoUsuario } = await cliente
    .from('usuario')
    .insert({ id: data.user.id, nome: conta.nome, email: conta.email, tipo: conta.tipo ?? 'fazenda', ativo: true });
  exigir(erroDoUsuario);
  return data.user.id;
}

export async function criarPerfilNaFazenda(
  cliente: ClienteDoServidor,
  vinculo: { readonly usuarioId: string; readonly fazendaId: string; readonly id?: string },
): Promise<void> {
  const { error } = await cliente.from('usuario_fazenda').insert({
    id: vinculo.id ?? idDoPerfilNaFazenda(),
    usuario_id: vinculo.usuarioId,
    fazenda_id: vinculo.fazendaId,
    perfil: 'gerente',
  });
  exigir(error);
}

export async function criarCadastro(
  cliente: ClienteDoServidor,
  cadastro: {
    readonly cliente: string;
    readonly fazenda: string;
    readonly cpf: string;
    readonly nome: string;
    readonly criadoEm?: string;
  },
): Promise<void> {
  const { error: erroDoCliente } = await cliente
    .from('cliente')
    .insert({ id: cadastro.cliente, nome: cadastro.nome, cpf_cnpj: cadastro.cpf, tipo_pessoa: 'fisica' });
  exigir(erroDoCliente);
  const { error: erroDaFazenda } = await cliente.from('fazenda').insert({
    id: cadastro.fazenda,
    cliente_id: cadastro.cliente,
    nome: cadastro.nome,
    uf: 'MT',
    fuso: 'America/Cuiaba',
    criado_em: cadastro.criadoEm ?? '2020-01-01T12:00:00.000Z',
  });
  exigir(erroDaFazenda);
}

export async function criarDono(
  cliente: ClienteDoServidor,
  vinculo: { readonly id: string; readonly usuarioId: string; readonly fazendaId: string },
): Promise<void> {
  const { error } = await cliente.from('vinculo_fazenda').insert({
    id: vinculo.id,
    usuario_id: vinculo.usuarioId,
    fazenda_id: vinculo.fazendaId,
    papel_vinculo: 'dono_cliente',
    origem: 'cliente_socio',
  });
  exigir(error);
}

export async function criarEvento(
  cliente: ClienteDoServidor,
  evento: {
    readonly id: string;
    readonly fazendaId: string;
    readonly autorId: string;
    readonly tipo: string;
    readonly situacao: string;
    readonly diaFato: string;
    readonly registradoEm: string;
    readonly sincronizadoEm: string;
    readonly origem?: string;
  },
): Promise<void> {
  const { error } = await cliente.from('evento').insert({
    id: evento.id,
    fazenda_id: evento.fazendaId,
    tipo: evento.tipo,
    dia_fato: evento.diaFato,
    registrado_em: evento.registradoEm,
    sincronizado_em: evento.sincronizadoEm,
    autor_id: evento.autorId,
    origem: evento.origem ?? 'app_campo',
    payload: {},
    payload_versao: 1,
    situacao: evento.situacao,
    regra_versao: 'contrato',
  });
  exigir(error);
}

export async function criarAcao(
  cliente: ClienteDoServidor,
  acao: {
    readonly id: string;
    readonly fazendaId: string;
    readonly autorId: string;
    readonly prazo: string;
    readonly situacao: 'aberta' | 'cancelada';
  },
): Promise<void> {
  const { error } = await cliente.from('acao_do_plano').insert({
    id: acao.id,
    fazenda_id: acao.fazendaId,
    versao: 1,
    titulo: `Ação ${acao.id.slice(-4)}`,
    detalhe: 'Contrato do motor',
    area: 'gestao',
    prioridade: 'media',
    origem: 'avulsa',
    prazo: acao.prazo,
    responsavel_id: acao.autorId,
    situacao: acao.situacao,
    ...(acao.situacao === 'cancelada' ? { motivo: 'Contrato do motor' } : {}),
    criada_por: acao.autorId,
  });
  exigir(error);
}

export async function criarAlerta(
  cliente: ClienteDoServidor,
  alerta: {
    readonly id: string;
    readonly fazendaId: string;
    readonly tipo: 'fazenda_sem_lancamentos' | 'acao_vencida';
    readonly origemId: string | null;
    readonly situacao: 'aberto' | 'tratado' | 'fechado';
    readonly tratadoPor?: string;
  },
): Promise<void> {
  const { error } = await cliente.from('alerta_da_fazenda').insert({
    id: alerta.id,
    fazenda_id: alerta.fazendaId,
    versao: 1,
    tipo: alerta.tipo,
    origem_id: alerta.origemId,
    gravidade: 'atencao',
    titulo: 'Alerta do contrato',
    detalhe: 'Contrato do motor',
    aberto_em: REGISTRADO_ULTIMO,
    situacao: alerta.situacao,
    ...(alerta.situacao === 'tratado'
      ? { justificativa: 'Tratado no contrato', tratado_por: alerta.tratadoPor, tratado_em: REGISTRADO_ULTIMO }
      : {}),
  });
  exigir(error);
}

export async function criarResposta(
  cliente: ClienteDoServidor,
  respondenteId: string,
  trimestre: string,
): Promise<void> {
  const { error } = await cliente.from('resposta_de_satisfacao').insert({
    id: CONTRATO.resposta,
    fazenda_id: CONTRATO.fazenda,
    cliente_id: CONTRATO.cliente,
    versao: 1,
    nota: 9,
    comentario: 'Contrato do motor',
    respondente_id: respondenteId,
    respondido_em: REGISTRADO_ULTIMO,
    trimestre,
  });
  exigir(error);
}
