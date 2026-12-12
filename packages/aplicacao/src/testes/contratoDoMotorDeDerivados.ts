import type {
  AcaoParaAlerta,
  AlertaEsperado,
  AlertaVigente,
  ClienteDoNps,
  DiaDaFazenda,
  Fuso,
  Instante,
  TransferenciaPendenteNoMotor,
} from '@central/dominio';
import type { DependenciasDoMotorDeDerivados } from '../derivados/portas.ts';

export type CenarioDoContratoDoMotor = {
  readonly fazendaId: string;
  readonly fazendaInexistente: string;
  readonly clienteId: string;
  readonly fuso: Fuso;
  readonly hoje: DiaDaFazenda;
  readonly acaoAberta: AcaoParaAlerta;
  readonly acaoFechada: AcaoParaAlerta;
  readonly ultimoLancamentoEm: Instante;
  readonly transferenciaPendente: TransferenciaPendenteNoMotor;
  readonly alertaAberto: AlertaVigente;
  readonly alertaTratado: AlertaVigente;
  readonly alertaFechado: AlertaVigente;
  readonly npsTrimestreRespondido: string;
  readonly npsTrimestreSemResposta: string;
  readonly npsCliente: ClienteDoNps;
  readonly clienteInexistente: string;
};

export type CasoDoContratoDoMotor = { readonly nome: string; readonly verificar: () => Promise<void> };

function naoConforme(mensagem: string): never {
  throw new Error(`Contrato do motor: ${mensagem}`);
}

async function verificarFazenda(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const lida = await portas.fazenda.ler(cenario.fazendaId);
  if (!(lida.ok && lida.valor !== null)) naoConforme('a fazenda não voltou');
  if (!(lida.valor.id === cenario.fazendaId)) naoConforme('a fazenda veio com outro id');
  if (!(lida.valor.clienteId === cenario.clienteId)) naoConforme('a fazenda veio com outro cliente');
  if (!(lida.valor.fuso === cenario.fuso)) naoConforme('a fazenda veio com outro fuso');
  const inexistente = await portas.fazenda.ler(cenario.fazendaInexistente);
  if (!(inexistente.ok && inexistente.valor === null)) naoConforme('a fazenda inexistente voltou');
}

async function verificarUltimoLancamento(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const lido = await portas.fazenda.lerUltimoLancamentoEm(cenario.fazendaId);
  if (!(lido.ok && lido.valor.em === cenario.ultimoLancamentoEm && lido.valor.temEventos))
    naoConforme('o último lançamento não voltou');
}

async function verificarAcoes(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const lidas = await portas.fazenda.lerAcoesAbertas(cenario.fazendaId);
  if (!lidas.ok) naoConforme('as ações abertas não voltaram');
  const aberta = lidas.valor.find((acao) => acao.id === cenario.acaoAberta.id);
  if (!(aberta !== undefined)) naoConforme('a ação aberta não voltou');
  if (!lidas.valor.every((acao) => acao.id !== cenario.acaoFechada.id)) naoConforme('a ação fechada voltou');
}

async function verificarFontes(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const lidas = await portas.fazenda.lerFontesDosAlertas(cenario.fazendaId, cenario.hoje);
  if (!lidas.ok) naoConforme('as fontes de alerta não voltaram');
  const fontes = lidas.valor;
  if (
    !Array.isArray(fontes.mortes) ||
    !Array.isArray(fontes.estoques) ||
    !Array.isArray(fontes.sanidades) ||
    !Array.isArray(fontes.categoriasSemPlanoNoPan) ||
    typeof fontes.rebanho !== 'number' ||
    typeof fontes.rotina !== 'object'
  ) {
    naoConforme('as fontes de alerta vieram fora da forma');
  }
}

async function verificarTransferencias(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const lidas = await portas.fazenda.lerTransferenciasPendentes(cenario.fazendaId);
  if (!lidas.ok) naoConforme('as transferências não voltaram');
  const pendente = lidas.valor.find(
    (transferencia) => transferencia.eventoId === cenario.transferenciaPendente.eventoId,
  );
  if (!(pendente !== undefined)) naoConforme('a transferência pendente não voltou');
}

async function verificarAlertasAbertos(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const lidos = await portas.alertas.lerAbertos(cenario.fazendaId);
  if (!lidos.ok) naoConforme('os alertas abertos não voltaram');
  const ids = lidos.valor.map((alerta) => alerta.id);
  if (!ids.includes(cenario.alertaAberto.id)) naoConforme('o alerta aberto não voltou');
  if (!ids.includes(cenario.alertaTratado.id)) naoConforme('o alerta tratado não voltou');
  if (ids.includes(cenario.alertaFechado.id)) naoConforme('o alerta fechado voltou');
}

function alertaNovo(): AlertaEsperado {
  return {
    tipo: 'acao_vencida',
    origemId: 'b99e0000-0000-4000-8000-000000000001',
    gravidade: 'atencao',
    titulo: 'Nova ação vencida',
    detalhe: 'Contrato do motor',
  };
}

async function verificarAbrir(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const novo = alertaNovo();
  const primeiro = await portas.alertas.abrir(cenario.fazendaId, cenario.ultimoLancamentoEm, [novo]);
  if (!(primeiro.ok && primeiro.valor === 1)) naoConforme('o alerta novo não abriu uma vez');
  const segundo = await portas.alertas.abrir(cenario.fazendaId, cenario.ultimoLancamentoEm, [novo]);
  if (!(segundo.ok && segundo.valor === 0)) naoConforme('o alerta novo abriu duas vezes');
  const tratado = await portas.alertas.abrir(cenario.fazendaId, cenario.ultimoLancamentoEm, [
    { ...novo, origemId: cenario.alertaTratado.origemId, tipo: cenario.alertaTratado.tipo },
  ]);
  if (!(tratado.ok && tratado.valor === 0)) naoConforme('o alerta tratado foi reaberto');
}

async function verificarFechar(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const ids = [cenario.alertaAberto.id, cenario.alertaTratado.id];
  const primeiro = await portas.alertas.fechar(ids);
  if (!(primeiro.ok && primeiro.valor === ids.length)) naoConforme('o aberto e o tratado não fecharam os dois');
  const segundo = await portas.alertas.fechar(ids);
  if (!(segundo.ok && segundo.valor === 0)) naoConforme('fechou de novo');
}

function fato(fazendaId: string, ocorrencia: string) {
  return {
    fazendaId,
    tipo: 'transferencia_sem_resposta' as const,
    ocorrencia,
    origemId: null,
    papeisDestinatarios: ['dono_cliente'] as const,
    perfisDestinatarios: ['gerente'] as const,
    gravidade: 'atencao' as const,
    titulo: 'Transferência sem resposta',
    texto: 'Contrato do motor',
  };
}

async function verificarFatos(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const um = fato(cenario.fazendaId, `contrato:${cenario.fazendaId}:1`);
  const primeiro = await portas.fatos.registrar([{ ...um }]);
  if (!(primeiro.ok && primeiro.valor === 1)) naoConforme('o fato novo não gravou uma vez');
  const segundo = await portas.fatos.registrar([{ ...um }]);
  if (!(segundo.ok && segundo.valor === 0)) naoConforme('o mesmo fato gravou de novo');
  const outro = await portas.fatos.registrar([fato(cenario.fazendaId, `contrato:${cenario.fazendaId}:2`)]);
  if (!(outro.ok && outro.valor === 1)) naoConforme('outro fato não gravou');
}

async function verificarNpsResposta(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const respondido = await portas.nps.temRespostaDoTrimestre(cenario.clienteId, cenario.npsTrimestreRespondido);
  if (!(respondido.ok && respondido.valor)) naoConforme('o trimestre respondido não voltou');
  const sem = await portas.nps.temRespostaDoTrimestre(cenario.clienteId, cenario.npsTrimestreSemResposta);
  if (!(sem.ok && !sem.valor)) naoConforme('o trimestre sem resposta voltou respondido');
}

async function verificarNpsCliente(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  const lido = await portas.nps.lerCliente(cenario.clienteId);
  if (!(lido.ok && JSON.stringify(lido.valor) === JSON.stringify(cenario.npsCliente)))
    naoConforme('o cliente do NPS divergiu');
  const inexistente = await portas.nps.lerCliente(cenario.clienteInexistente);
  if (!(inexistente.ok && inexistente.valor === null)) naoConforme('o cliente inexistente voltou');
}

function casosDaLeitura(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  return [
    {
      nome: 'lê a fazenda com fuso e cliente, e a inexistente como null',
      verificar: () => verificarFazenda(portas, cenario),
    },
    { nome: 'lê o último lançamento', verificar: () => verificarUltimoLancamento(portas, cenario) },
    { nome: 'lê só as ações abertas', verificar: () => verificarAcoes(portas, cenario) },
    { nome: 'lê as transferências ainda pendentes', verificar: () => verificarTransferencias(portas, cenario) },
    { nome: 'lê as fontes de alerta agregadas (D2)', verificar: () => verificarFontes(portas, cenario) },
  ];
}

function casosDosAlertas(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  return [
    { nome: 'lê aberto e tratado, e não lê o fechado', verificar: () => verificarAlertasAbertos(portas, cenario) },
    { nome: 'abre uma vez, não duplica e não reabre o tratado', verificar: () => verificarAbrir(portas, cenario) },
    { nome: 'fecha o aberto e o tratado uma vez', verificar: () => verificarFechar(portas, cenario) },
  ];
}

function casosDosFatosENps(portas: DependenciasDoMotorDeDerivados, cenario: CenarioDoContratoDoMotor) {
  return [
    { nome: 'registra o fato uma vez por ocorrência', verificar: () => verificarFatos(portas, cenario) },
    { nome: 'responde se o trimestre já foi respondido', verificar: () => verificarNpsResposta(portas, cenario) },
    { nome: 'lê os dados do cliente do NPS e o inexistente', verificar: () => verificarNpsCliente(portas, cenario) },
  ];
}

export function casosDoContratoDoMotorDeDerivados(
  portas: DependenciasDoMotorDeDerivados,
  cenario: CenarioDoContratoDoMotor,
): ReadonlyArray<CasoDoContratoDoMotor> {
  return [
    ...casosDaLeitura(portas, cenario),
    ...casosDosAlertas(portas, cenario),
    ...casosDosFatosENps(portas, cenario),
  ];
}

export {
  CASOS_DO_ULTIMO_LANCAMENTO_DO_CAMPO,
  casosDoUltimoLancamentoDoCampo,
  type CasoDoUltimoLancamentoDoCampo,
} from './casosDoUltimoLancamentoDoCampo.ts';
