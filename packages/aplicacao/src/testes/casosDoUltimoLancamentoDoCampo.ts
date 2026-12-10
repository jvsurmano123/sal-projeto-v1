import {
  DIAS_SEM_LANCAMENTO_PADRAO,
  condicoesDeAlertaDaFazenda,
  criarDiaDaFazenda,
  paraInstante,
  ultimoLancamentoDoCampo,
  type DiaDaFazenda,
  type EventoDoCampoParaUltimoLancamento,
} from '@central/dominio';
import type { DependenciasDoMotorDeDerivados } from '../derivados/portas.ts';

export type CasoDoUltimoLancamentoDoCampo = {
  readonly nome: string;
  readonly clienteId: string;
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly autor: 'fazenda' | 'maxima';
  readonly evento: EventoDoCampoParaUltimoLancamento;
  readonly conta: boolean;
};

const REGISTRADO_RECENTE = paraInstante(Date.parse('2026-12-08T12:00:00.000Z'));
const AGORA_DO_ULTIMO_LANCAMENTO = paraInstante(Date.parse('2026-12-09T12:00:00.000Z'));
const DIA_DO_ULTIMO_LANCAMENTO = criarDiaDaFazenda('2026-12-09');

export type CasoDoContratoDoMotor = { readonly nome: string; readonly verificar: () => Promise<void> };

function diaDoUltimoLancamento(): DiaDaFazenda {
  if (!DIA_DO_ULTIMO_LANCAMENTO.ok) throw new Error('dia do contrato do último lançamento inválido');
  return DIA_DO_ULTIMO_LANCAMENTO.valor;
}

function lancamento(tipo: string, situacao: string, autor: 'fazenda' | 'maxima'): EventoDoCampoParaUltimoLancamento {
  return {
    origem: 'app_campo',
    tipo,
    situacao,
    autorTemVinculoComAFazenda: autor === 'fazenda',
    autorEhDaEquipeMaxima: autor === 'maxima',
    registradoEm: REGISTRADO_RECENTE,
  };
}

export const CASOS_DO_ULTIMO_LANCAMENTO_DO_CAMPO: ReadonlyArray<CasoDoUltimoLancamentoDoCampo> = [
  {
    nome: 'só visita da Máxima não conta e o alerta abre',
    clienteId: 'b9f20000-0000-4000-8000-000000000001',
    fazendaId: 'b9f00000-0000-4000-8000-000000000001',
    eventoId: 'b9f10000-0000-4000-8000-000000000001',
    autor: 'maxima',
    evento: lancamento('visita_aberta', 'aceito', 'maxima'),
    conta: false,
  },
  {
    nome: 'só lançamento rejeitado não conta e o alerta abre',
    clienteId: 'b9f20000-0000-4000-8000-000000000002',
    fazendaId: 'b9f00000-0000-4000-8000-000000000002',
    eventoId: 'b9f10000-0000-4000-8000-000000000002',
    autor: 'fazenda',
    evento: lancamento('distribuicao', 'rejeitado', 'fazenda'),
    conta: false,
  },
  {
    nome: 'só lançamento anulado não conta e o alerta abre',
    clienteId: 'b9f20000-0000-4000-8000-000000000003',
    fazendaId: 'b9f00000-0000-4000-8000-000000000003',
    eventoId: 'b9f10000-0000-4000-8000-000000000003',
    autor: 'fazenda',
    evento: lancamento('distribuicao', 'anulado', 'fazenda'),
    conta: false,
  },
  {
    nome: 'lançamento pendente conta e o alerta não abre',
    clienteId: 'b9f20000-0000-4000-8000-000000000004',
    fazendaId: 'b9f00000-0000-4000-8000-000000000004',
    eventoId: 'b9f10000-0000-4000-8000-000000000004',
    autor: 'fazenda',
    evento: lancamento('distribuicao', 'aguardando_aprovacao', 'fazenda'),
    conta: true,
  },
  {
    nome: 'lançamento aceito conta e o alerta não abre',
    clienteId: 'b9f20000-0000-4000-8000-000000000005',
    fazendaId: 'b9f00000-0000-4000-8000-000000000005',
    eventoId: 'b9f10000-0000-4000-8000-000000000005',
    autor: 'fazenda',
    evento: lancamento('distribuicao', 'aceito', 'fazenda'),
    conta: true,
  },
  {
    nome: 'lançamento em revisão conta e o alerta não abre',
    clienteId: 'b9f20000-0000-4000-8000-000000000006',
    fazendaId: 'b9f00000-0000-4000-8000-000000000006',
    eventoId: 'b9f10000-0000-4000-8000-000000000006',
    autor: 'fazenda',
    evento: lancamento('distribuicao', 'em_revisao', 'fazenda'),
    conta: true,
  },
];

function naoConforme(mensagem: string): never {
  throw new Error(`Contrato do motor: ${mensagem}`);
}

export function casosDoUltimoLancamentoDoCampo(
  portas: Pick<DependenciasDoMotorDeDerivados, 'fazenda'>,
  casos: ReadonlyArray<CasoDoUltimoLancamentoDoCampo> = CASOS_DO_ULTIMO_LANCAMENTO_DO_CAMPO,
): ReadonlyArray<CasoDoContratoDoMotor> {
  return casos.map((caso) => ({
    nome: caso.nome,
    verificar: async () => {
      const lido = await portas.fazenda.lerUltimoLancamentoEm(caso.fazendaId);
      if (!lido.ok) naoConforme(`${caso.nome}: o último lançamento não voltou`);
      if (!lido.valor.temEventos) naoConforme(`${caso.nome}: a fazenda deveria ter evento`);
      const esperado = ultimoLancamentoDoCampo([caso.evento]);
      if (lido.valor.em !== esperado) naoConforme(`${caso.nome}: o último lançamento divergiu`);
      const alertas = condicoesDeAlertaDaFazenda({
        ativa: true,
        ultimoLancamentoEm: lido.valor.em,
        temEventos: lido.valor.temEventos,
        acoes: [],
        hoje: diaDoUltimoLancamento(),
        agora: AGORA_DO_ULTIMO_LANCAMENTO,
        diasSemLancamento: DIAS_SEM_LANCAMENTO_PADRAO,
      });
      const abriu = alertas.some((alerta) => alerta.tipo === 'fazenda_sem_lancamentos');
      if (abriu === caso.conta) naoConforme(`${caso.nome}: o alerta ${caso.conta ? 'não ' : ''}abriu`);
    },
  }));
}
