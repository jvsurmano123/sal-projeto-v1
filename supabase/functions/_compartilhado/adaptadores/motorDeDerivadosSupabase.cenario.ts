import type { CenarioDoContratoDoMotor } from '@central/aplicacao/testes/contratoDoMotorDeDerivados.ts';
import { CASOS_DO_ULTIMO_LANCAMENTO_DO_CAMPO } from '@central/aplicacao/testes/contratoDoMotorDeDerivados.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import {
  CONTRATO,
  MOTOR,
  REGISTRADO_ULTIMO,
  SINCRONIZADO_PENDENTE,
  criarAcao,
  criarAlerta,
  criarCadastro,
  criarDono,
  criarEvento,
  criarPerfilNaFazenda,
  criarResposta,
  criarUsuario,
  dia,
  fuso,
  instante,
} from './motorDeDerivadosSupabase.fixtures.ts';

const AGORA_DO_MOTOR = '2026-12-09T16:00:00.000Z';

type Pessoas = { readonly responsavel: string; readonly dono: string };

async function criarPessoas(cliente: ClienteDoServidor, prefixo: string): Promise<Pessoas> {
  const responsavel = await criarUsuario(cliente, {
    email: `${prefixo}-responsavel@contrato.teste`,
    nome: 'Responsável do contrato',
  });
  const dono = await criarUsuario(cliente, {
    email: `${prefixo}-dono@contrato.teste`,
    nome: 'Dono do contrato',
  });
  return { responsavel, dono };
}

async function criarEventosDoContrato(cliente: ClienteDoServidor, autorId: string): Promise<void> {
  const eventos = [
    { id: CONTRATO.eventoUltimo, tipo: 'distribuicao', situacao: 'aceito', diaFato: '2026-12-01' },
    { id: CONTRATO.eventoPendente, tipo: 'transferencia', situacao: 'aguardando_aprovacao', diaFato: '2026-12-07' },
    { id: CONTRATO.eventoRespondido, tipo: 'transferencia', situacao: 'aceito', diaFato: '2026-12-01' },
  ];
  for (const evento of eventos) {
    await criarEvento(cliente, {
      ...evento,
      fazendaId: CONTRATO.fazenda,
      autorId,
      registradoEm: REGISTRADO_ULTIMO,
      sincronizadoEm: evento.id === CONTRATO.eventoPendente ? SINCRONIZADO_PENDENTE : REGISTRADO_ULTIMO,
    });
  }
}

async function criarAcoesDoContrato(cliente: ClienteDoServidor, autorId: string): Promise<void> {
  await criarAcao(cliente, {
    id: CONTRATO.acaoAberta,
    fazendaId: CONTRATO.fazenda,
    autorId,
    prazo: '2026-12-08',
    situacao: 'aberta',
  });
  await criarAcao(cliente, {
    id: CONTRATO.acaoFechada,
    fazendaId: CONTRATO.fazenda,
    autorId,
    prazo: '2026-12-01',
    situacao: 'cancelada',
  });
}

async function criarAlertasDoContrato(cliente: ClienteDoServidor, tratadoPor: string): Promise<void> {
  const alertas = [
    { id: CONTRATO.alertaAberto, tipo: 'fazenda_sem_lancamentos', origemId: null, situacao: 'aberto' },
    { id: CONTRATO.alertaTratado, tipo: 'acao_vencida', origemId: CONTRATO.acaoAberta, situacao: 'tratado' },
    { id: CONTRATO.alertaFechado, tipo: 'fazenda_sem_lancamentos', origemId: null, situacao: 'fechado' },
  ] as const;
  for (const alerta of alertas) {
    await criarAlerta(cliente, {
      ...alerta,
      fazendaId: CONTRATO.fazenda,
      ...(alerta.situacao === 'tratado' ? { tratadoPor } : {}),
    });
  }
}

const CENARIO: CenarioDoContratoDoMotor = {
  fazendaId: CONTRATO.fazenda,
  fazendaInexistente: 'b99c0000-0000-4000-8000-000000000001',
  clienteId: CONTRATO.cliente,
  fuso: fuso(),
  hoje: dia('2026-12-09'),
  acaoAberta: {
    id: CONTRATO.acaoAberta,
    titulo: 'Ação do contrato',
    prazo: dia('2026-12-08'),
    prioridade: 'media',
    situacao: 'aberta',
  },
  acaoFechada: {
    id: CONTRATO.acaoFechada,
    titulo: 'Ação fechada',
    prazo: dia('2026-12-01'),
    prioridade: 'media',
    situacao: 'cancelada',
  },
  ultimoLancamentoEm: instante(REGISTRADO_ULTIMO),
  transferenciaPendente: { eventoId: CONTRATO.eventoPendente, sincronizadoEm: instante(SINCRONIZADO_PENDENTE) },
  alertaAberto: { id: CONTRATO.alertaAberto, tipo: 'fazenda_sem_lancamentos', origemId: null },
  alertaTratado: { id: CONTRATO.alertaTratado, tipo: 'acao_vencida', origemId: CONTRATO.acaoAberta },
  alertaFechado: { id: CONTRATO.alertaFechado, tipo: 'fazenda_sem_lancamentos', origemId: null },
  npsTrimestreRespondido: '2026-T3',
  npsTrimestreSemResposta: '2026-T4',
  npsCliente: {
    primeiraFazendaId: CONTRATO.fazenda,
    fazendas: [{ id: CONTRATO.fazenda, criadoEm: instante('2020-01-01T12:00:00.000Z'), fuso: fuso() }],
    donosAtivos: 1,
  },
  clienteInexistente: 'b99c0000-0000-4000-8000-000000000002',
};

export async function criarFixturesDoMotor(cliente: ClienteDoServidor): Promise<CenarioDoContratoDoMotor> {
  const pessoas = await criarPessoas(cliente, 'motor-contrato');
  await criarCadastro(cliente, {
    cliente: CONTRATO.cliente,
    fazenda: CONTRATO.fazenda,
    cpf: '52998224725',
    nome: 'Fazenda do contrato do motor',
  });
  await criarDono(cliente, { id: CONTRATO.vinculo, usuarioId: pessoas.dono, fazendaId: CONTRATO.fazenda });
  await criarPerfilNaFazenda(cliente, { usuarioId: pessoas.responsavel, fazendaId: CONTRATO.fazenda });
  await criarEventosDoContrato(cliente, pessoas.responsavel);
  await criarAcoesDoContrato(cliente, pessoas.responsavel);
  await criarAlertasDoContrato(cliente, pessoas.responsavel);
  await criarResposta(cliente, pessoas.responsavel, '2026-T3');
  return CENARIO;
}

async function criarEventosDoMotor(cliente: ClienteDoServidor, autorId: string): Promise<void> {
  await criarEvento(cliente, {
    id: MOTOR.eventoUltimo,
    fazendaId: MOTOR.fazenda,
    autorId,
    tipo: 'distribuicao',
    situacao: 'aceito',
    diaFato: '2026-11-20',
    registradoEm: '2026-11-20T12:00:00.000Z',
    sincronizadoEm: '2026-11-20T12:00:00.000Z',
  });
  await criarEvento(cliente, {
    id: MOTOR.eventoPendente,
    fazendaId: MOTOR.fazenda,
    autorId,
    tipo: 'transferencia',
    situacao: 'aguardando_aprovacao',
    diaFato: '2026-11-20',
    registradoEm: '2026-11-20T12:00:00.000Z',
    sincronizadoEm: '2026-12-06T12:00:00.000Z',
  });
}

export async function criarFazendaDoMotor(cliente: ClienteDoServidor): Promise<void> {
  const pessoas = await criarPessoas(cliente, 'motor-contrato-fazenda');
  await criarCadastro(cliente, {
    cliente: MOTOR.cliente,
    fazenda: MOTOR.fazenda,
    cpf: '11144477735',
    nome: 'Fazenda do motor do contrato',
  });
  await criarDono(cliente, { id: MOTOR.vinculo, usuarioId: pessoas.dono, fazendaId: MOTOR.fazenda });
  await criarPerfilNaFazenda(cliente, { usuarioId: pessoas.responsavel, fazendaId: MOTOR.fazenda });
  await criarEventosDoMotor(cliente, pessoas.responsavel);
  await criarAcao(cliente, {
    id: MOTOR.acaoAberta,
    fazendaId: MOTOR.fazenda,
    autorId: pessoas.responsavel,
    prazo: '2026-12-08',
    situacao: 'aberta',
  });
}

export { NPS_NO_FUSO, criarNpsNoFuso } from './npsNoFusoDoContrato.ts';

export async function criarFazendasDosCasosDoUltimoLancamento(cliente: ClienteDoServidor): Promise<void> {
  for (const [indice, caso] of CASOS_DO_ULTIMO_LANCAMENTO_DO_CAMPO.entries()) {
    await criarCadastro(cliente, {
      cliente: caso.clienteId,
      fazenda: caso.fazendaId,
      cpf: String(10_000_000_001 + indice),
      nome: `Fazenda ${String(indice + 1)} do último lançamento`,
    });
    const autorId = await criarUsuario(cliente, {
      email: `ultimo-lancamento-${String(indice + 1)}@contrato.teste`,
      nome: `Autor ${String(indice + 1)} do último lançamento`,
      tipo: caso.autor,
    });
    if (caso.autor === 'fazenda') {
      await criarPerfilNaFazenda(cliente, { usuarioId: autorId, fazendaId: caso.fazendaId });
    }
    await criarEvento(cliente, {
      id: caso.eventoId,
      fazendaId: caso.fazendaId,
      autorId,
      tipo: caso.evento.tipo,
      situacao: caso.evento.situacao,
      diaFato: '2026-12-08',
      registradoEm: '2026-12-08T12:00:00.000Z',
      sincronizadoEm: '2026-12-08T12:00:00.000Z',
      origem: caso.evento.origem,
    });
  }
}

export {
  PAGINA_CURTA,
  PAGINA_CURTA_INVALIDOS,
  PAGINA_CURTA_NADA_CONTA,
  criarFazendaDaPaginaCurta,
  criarFazendaDaPaginaCurtaInvalida,
  criarFazendaDaPaginaCurtaSemContar,
} from './paginaCurtaDoContrato.ts';

export const AGORA_DO_MOTOR_CONTRATO = instante(AGORA_DO_MOTOR);
