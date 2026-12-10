import type { CenarioDoContratoDoMotor } from '@central/aplicacao/testes/contratoDoMotorDeDerivados.ts';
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
  criarResposta,
  criarUsuario,
  dia,
  fuso,
  instante,
} from './motorDeDerivadosSupabase.fixtures.ts';

const AGORA_DO_MOTOR = '2026-12-09T16:00:00.000Z';

type Pessoas = { readonly responsavel: string; readonly dono: string };

async function criarPessoas(cliente: ClienteDoServidor, prefixo: string): Promise<Pessoas> {
  const responsavel = await criarUsuario(cliente, `${prefixo}-responsavel@contrato.teste`, 'Responsável do contrato');
  const dono = await criarUsuario(cliente, `${prefixo}-dono@contrato.teste`, 'Dono do contrato');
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
  await criarEventosDoMotor(cliente, pessoas.responsavel);
  await criarAcao(cliente, {
    id: MOTOR.acaoAberta,
    fazendaId: MOTOR.fazenda,
    autorId: pessoas.responsavel,
    prazo: '2026-12-08',
    situacao: 'aberta',
  });
}

export const NPS_NO_FUSO = {
  clienteAntes: 'b9e00000-0000-4000-8000-000000000001',
  fazendaAntes: 'b9e10000-0000-4000-8000-000000000001',
  vinculoAntes: 'b9e20000-0000-4000-8000-000000000001',
  clienteNoTrimestre: 'b9e00000-0000-4000-8000-000000000002',
  fazendaNoTrimestre: 'b9e10000-0000-4000-8000-000000000002',
  vinculoNoTrimestre: 'b9e20000-0000-4000-8000-000000000002',
} as const;

type FazendaDoNpsNoFuso = {
  readonly clienteId: string;
  readonly fazendaId: string;
  readonly vinculoId: string;
  readonly cpf: string;
  readonly criadoEm: string;
  readonly email: string;
};

const FAZENDAS_DO_NPS_NO_FUSO: ReadonlyArray<FazendaDoNpsNoFuso> = [
  {
    clienteId: NPS_NO_FUSO.clienteAntes,
    fazendaId: NPS_NO_FUSO.fazendaAntes,
    vinculoId: NPS_NO_FUSO.vinculoAntes,
    cpf: '10000000011',
    criadoEm: '2026-10-01T02:00:00.000Z',
    email: 'nps-antes@contrato.teste',
  },
  {
    clienteId: NPS_NO_FUSO.clienteNoTrimestre,
    fazendaId: NPS_NO_FUSO.fazendaNoTrimestre,
    vinculoId: NPS_NO_FUSO.vinculoNoTrimestre,
    cpf: '10000000012',
    criadoEm: '2026-10-01T05:00:00.000Z',
    email: 'nps-no-trimestre@contrato.teste',
  },
];

async function criarFazendaDoNps(cliente: ClienteDoServidor, fazenda: FazendaDoNpsNoFuso): Promise<void> {
  await criarCadastro(cliente, {
    cliente: fazenda.clienteId,
    fazenda: fazenda.fazendaId,
    cpf: fazenda.cpf,
    nome: `Fazenda ${fazenda.email}`,
    criadoEm: fazenda.criadoEm,
  });
  const dono = await criarUsuario(cliente, { email: fazenda.email, nome: `Dono ${fazenda.email}` });
  await criarDono(cliente, {
    id: fazenda.vinculoId,
    usuarioId: dono,
    fazendaId: fazenda.fazendaId,
  });
}

export async function criarNpsNoFuso(cliente: ClienteDoServidor): Promise<void> {
  for (const fazenda of FAZENDAS_DO_NPS_NO_FUSO) await criarFazendaDoNps(cliente, fazenda);
}

export const AGORA_DO_MOTOR_CONTRATO = instante(AGORA_DO_MOTOR);
