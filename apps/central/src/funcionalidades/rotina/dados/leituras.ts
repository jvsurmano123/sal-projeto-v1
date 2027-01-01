import {
  sucesso,
  situacaoDaFrequencia,
  visitasContratadasNoMes,
  type SituacaoDaFrequencia,
  type Visita,
} from '@central/dominio';
import type { ContratoLido, FazendaDaCarteira } from '@central/aplicacao';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { diasDaSemanaDe, useLeitura } from '../../comum';
import { diaDaGestao } from '../../comum/dados/hojeDaGestao.ts';

export function useAcoes(fazendaId: string | null) {
  const { gestao } = useCasosDeUso();
  return useLeitura(useCallback(() => gestao.lerAcoes({ fazendaId }), [gestao, fazendaId]));
}

export function useAlertas() {
  const { gestao } = useCasosDeUso();
  return useLeitura(gestao.lerAlertas);
}

export function useVisitas(inicio: string, fim: string) {
  const { gestao } = useCasosDeUso();
  return useLeitura(useCallback(() => gestao.lerVisitas({ inicio, fim }), [gestao, inicio, fim]));
}

export function useVisita(id: string) {
  const { gestao } = useCasosDeUso();
  return useLeitura(useCallback(() => gestao.lerVisita(id), [gestao, id]));
}

export function useMeuDia(hoje: string) {
  const { gestao } = useCasosDeUso();
  return useLeitura(
    useCallback(async () => {
      const semana = diasDaSemanaDe(hoje);
      const [visitas, alertas, acoes] = await Promise.all([
        gestao.lerVisitas({ inicio: semana[0] ?? hoje, fim: semana[6] ?? hoje }),
        gestao.lerAlertas(),
        gestao.lerAcoes({ fazendaId: null }),
      ]);
      if (!visitas.ok) return visitas;
      if (!alertas.ok) return alertas;
      if (!acoes.ok) return acoes;
      return sucesso({ ...visitas.valor, alertas: alertas.valor, acoes: acoes.valor });
    }, [gestao, hoje]),
  );
}

export type FrequenciaDoCliente = {
  readonly clienteId: string;
  readonly clienteNome: string;
  readonly contratado: number | null;
  readonly realizado: number;
  readonly situacao: SituacaoDaFrequencia | null;
};

function intervaloDoMes(dia: string): { inicio: string; fim: string } {
  const [ano, mes] = dia.split('-');
  const ultimoDia = new Date(Date.UTC(Number(ano), Number(mes), 0)).toISOString().slice(0, 10);
  return { inicio: `${dia.slice(0, 7)}-01`, fim: ultimoDia };
}

export function frequenciaDoMes(
  visitas: ReadonlyArray<Visita>,
  contratos: ReadonlyArray<ContratoLido>,
  fazendas: ReadonlyArray<FazendaDaCarteira>,
): ReadonlyArray<FrequenciaDoCliente> {
  const clientes = new Map<string, { nome: string; fazendas: string[] }>();
  for (const fazenda of fazendas) {
    const atual = clientes.get(fazenda.clienteId) ?? { nome: fazenda.clienteNome, fazendas: [] };
    atual.fazendas.push(fazenda.fazendaId);
    clientes.set(fazenda.clienteId, atual);
  }
  const concluidas = visitas.filter(({ situacao }) => situacao === 'concluida');
  return [...clientes].map(([clienteId, cliente]) => {
    const contrato = contratos.find(
      ({ clienteId: doContrato, situacao }) => doContrato === clienteId && situacao === 'vigente',
    );
    const contratado =
      contrato === undefined
        ? null
        : contrato.fazendas.reduce((soma, { frequencia }) => soma + visitasContratadasNoMes(frequencia), 0);
    const doContrato = new Set(contrato?.fazendas.map(({ fazendaId }) => fazendaId) ?? []);
    const realizado = concluidas.filter(({ fazendaId }) => doContrato.has(fazendaId)).length;
    return {
      clienteId,
      clienteNome: cliente.nome,
      contratado,
      realizado,
      situacao: contratado === null ? null : situacaoDaFrequencia(contratado, realizado),
    };
  });
}

export function useFrequenciaDoMes(hoje: string) {
  const { gestao, consultarCarteira } = useCasosDeUso();
  return useLeitura(
    useCallback(async () => {
      const { inicio, fim } = intervaloDoMes(hoje);
      const [visitas, contratos, carteira] = await Promise.all([
        gestao.lerVisitas({ inicio, fim }),
        gestao.lerContratos(),
        consultarCarteira({ hoje: diaDaGestao(hoje) }),
      ]);
      if (!visitas.ok) return visitas;
      if (!contratos.ok) return contratos;
      if (!carteira.ok) return carteira;
      return sucesso({
        clientes: frequenciaDoMes(visitas.valor.visitas, contratos.valor, carteira.valor.fazendas),
        ilegiveis: visitas.valor.ilegiveis.length,
      });
    }, [gestao, consultarCarteira, hoje]),
  );
}
