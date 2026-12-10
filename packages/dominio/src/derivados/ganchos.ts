import {
  contarDiasEntre,
  paraDiaDaFazenda,
  type DiaDaFazenda,
  type Fuso,
  type Instante,
} from '../compartilhado/datas.ts';
import { DIAS_PARA_O_GERENTE_RECEBER, passaramOsDiasDeEspera } from '../campo/aprovacaoDoLancamento.ts';
import { DIAS_DO_LEMBRETE_DO_NPS } from './datas.ts';
import type { EntradaDoNpsSemResposta, FatoDeAvisoDoMotor, TransferenciaPendenteNoMotor } from './tipos.ts';

export function transferenciaSemResposta(
  pendente: TransferenciaPendenteNoMotor,
  agora: Instante,
): FatoDeAvisoDoMotor | null {
  if (!passaramOsDiasDeEspera(pendente.sincronizadoEm, agora)) return null;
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

export type ClienteDoNps = {
  readonly primeiraFazendaId: string;
  readonly fazendas: ReadonlyArray<{ readonly id: string; readonly criadoEm: Instante; readonly fuso: Fuso }>;
  readonly donosAtivos: number;
};

export function podeLembrarDoNps(
  cliente: ClienteDoNps | null,
  inicioDoTrimestre: DiaDaFazenda,
): { readonly primeiraFazendaId: string } | null {
  if (cliente === null) return null;
  if (!cliente.fazendas.some((fazenda) => paraDiaDaFazenda(fazenda.criadoEm, fazenda.fuso) < inicioDoTrimestre))
    return null;
  if (cliente.donosAtivos === 0) return null;
  return { primeiraFazendaId: cliente.primeiraFazendaId };
}
