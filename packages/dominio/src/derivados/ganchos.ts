import { contarDiasEntre, type Instante } from '../compartilhado/datas.ts';
import { DIAS_PARA_O_GERENTE_RECEBER } from '../campo/aprovacaoDoLancamento.ts';
import { DIAS_DO_LEMBRETE_DO_NPS } from './datas.ts';
import type { EntradaDoNpsSemResposta, FatoDeAvisoDoMotor, TransferenciaPendenteNoMotor } from './tipos.ts';

const MILISSEGUNDOS_POR_DIA = 86_400_000;

export function transferenciaSemResposta(
  pendente: TransferenciaPendenteNoMotor,
  agora: Instante,
): FatoDeAvisoDoMotor | null {
  if (agora - pendente.sincronizadoEm < DIAS_PARA_O_GERENTE_RECEBER * MILISSEGUNDOS_POR_DIA) return null;
  return {
    tipo: 'transferencia_sem_resposta',
    ocorrencia: `transferencia:${pendente.eventoId}`,
    origemId: pendente.eventoId,
    papeisDestinatarios: ['dono_cliente'],
    perfisDestinatarios: ['gerente'],
    gravidade: 'atencao',
    titulo: 'Transferência sem resposta',
    texto: `Sem resposta do capataz em ${String(DIAS_PARA_O_GERENTE_RECEBER)} dias.`,
  };
}

export function npsSemResposta(entrada: EntradaDoNpsSemResposta): FatoDeAvisoDoMotor | null {
  if (entrada.resposta === 'respondida') return null;
  if (contarDiasEntre(entrada.inicioDoTrimestre, entrada.hoje) < DIAS_DO_LEMBRETE_DO_NPS) return null;
  return {
    tipo: 'nps_sem_resposta',
    ocorrencia: `nps:${entrada.clienteId}:${entrada.trimestre}`,
    origemId: null,
    papeisDestinatarios: ['dono_cliente'],
    perfisDestinatarios: [],
    gravidade: 'atencao',
    titulo: 'NPS do trimestre sem resposta',
    texto: `O NPS de ${entrada.trimestre} ainda não foi respondido.`,
  };
}
