import { describe, it } from 'vitest';
import { diaDeTeste, fusoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import type { AcaoParaAlerta, AlertaVigente } from '@central/dominio';
import { criarMotorDeDerivadosEmMemoria, type DadosDoMotorEmMemoria } from '../testes/index.ts';
import {
  CASOS_DO_ULTIMO_LANCAMENTO_DO_CAMPO,
  casosDoContratoDoMotorDeDerivados,
  casosDoUltimoLancamentoDoCampo,
  type CenarioDoContratoDoMotor,
} from '../testes/contratoDoMotorDeDerivados.ts';

const FAZENDA = 'fazenda-do-contrato';
const CLIENTE = 'cliente-do-contrato';
const FUSO = fusoDeTeste('America/Cuiaba');
const ULTIMO = instanteDeTeste('2026-12-01T12:00:00-04:00');

const ABERTA: AcaoParaAlerta = {
  id: 'acao-aberta',
  titulo: 'Revisar sal',
  prazo: diaDeTeste('2026-12-08'),
  prioridade: 'media',
  situacao: 'aberta',
};
const FECHADA: AcaoParaAlerta = { ...ABERTA, id: 'acao-fechada', situacao: 'feita' };
const ABERTO: AlertaVigente = { id: 'alerta-aberto', tipo: 'fazenda_sem_lancamentos', origemId: null };
const TRATADO: AlertaVigente = { id: 'alerta-tratado', tipo: 'acao_vencida', origemId: 'acao-aberta' };
const FECHADO: AlertaVigente = { id: 'alerta-fechado', tipo: 'fazenda_sem_lancamentos', origemId: 'antiga' };

const CENARIO: CenarioDoContratoDoMotor = {
  fazendaId: FAZENDA,
  fazendaInexistente: 'fazenda-inexistente',
  clienteId: CLIENTE,
  fuso: FUSO,
  hoje: diaDeTeste('2026-12-09'),
  acaoAberta: ABERTA,
  acaoFechada: FECHADA,
  ultimoLancamentoEm: ULTIMO,
  transferenciaPendente: { eventoId: 'evento-pendente', sincronizadoEm: instanteDeTeste('2026-12-07T12:00:00Z') },
  alertaAberto: ABERTO,
  alertaTratado: TRATADO,
  alertaFechado: FECHADO,
  npsTrimestreRespondido: '2026-T4',
  npsTrimestreSemResposta: '2027-T1',
  npsCliente: {
    primeiraFazendaId: FAZENDA,
    fazendas: [{ id: FAZENDA, criadoEm: instanteDeTeste('2020-01-01T12:00:00Z'), fuso: FUSO }],
    donosAtivos: 1,
  },
  clienteInexistente: 'cliente-inexistente',
};

function cenario() {
  const inicial: DadosDoMotorEmMemoria = {
    agora: ULTIMO,
    fazenda: { id: FAZENDA, clienteId: CLIENTE, fuso: FUSO, ativa: true },
    ultimoLancamentoEm: ULTIMO,
    acoes: [ABERTA, FECHADA],
    transferencias: [CENARIO.transferenciaPendente],
    npsDoTrimestre: 'sem_resposta',
    npsRespostas: [CENARIO.npsTrimestreRespondido],
    npsCliente: CENARIO.npsCliente,
  };
  const motor = criarMotorDeDerivadosEmMemoria(inicial);
  motor.alertas.push(
    { ...ABERTO, situacao: 'aberto', gravidade: 'atencao' },
    { ...TRATADO, situacao: 'tratado', gravidade: 'atencao' },
    { ...FECHADO, situacao: 'fechado', gravidade: 'atencao' },
  );
  return motor;
}

describe('ENG-223 · contrato das portas do motor de derivados contra o dublê', () => {
  it('cumpre os casos de leitura, alertas, fatos e NPS', async () => {
    const motor = cenario();
    for (const caso of casosDoContratoDoMotorDeDerivados(motor.portas, CENARIO)) {
      try {
        await caso.verificar();
      } catch (erro) {
        throw new Error(`${caso.nome}: ${erro instanceof Error ? erro.message : String(erro)}`);
      }
    }
  });

  it('conta só o lançamento do campo nos seis casos (D-1016)', async () => {
    const motor = criarMotorDeDerivadosEmMemoria({
      agora: ULTIMO,
      fazenda: { id: FAZENDA, clienteId: CLIENTE, fuso: FUSO, ativa: true },
      ultimoLancamentoEm: null,
      acoes: [],
      transferencias: [],
      npsDoTrimestre: 'sem_resposta',
      eventosDoCampo: Object.fromEntries(
        CASOS_DO_ULTIMO_LANCAMENTO_DO_CAMPO.map((caso) => [caso.fazendaId, [caso.evento]]),
      ),
    });
    for (const caso of casosDoUltimoLancamentoDoCampo(motor.portas)) {
      try {
        await caso.verificar();
      } catch (erro) {
        throw new Error(`${caso.nome}: ${erro instanceof Error ? erro.message : String(erro)}`);
      }
    }
  });
});
