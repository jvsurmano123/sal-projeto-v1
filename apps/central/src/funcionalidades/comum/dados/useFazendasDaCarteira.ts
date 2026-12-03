import { useCallback, useMemo } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from './useLeitura.ts';

const SEM_FAZENDAS: ReadonlyArray<never> = [];

export function useFazendasDaCarteira() {
  const { consultarCarteira } = useCasosDeUso();
  const { situacao } = useLeitura(consultarCarteira);
  const fazendas = situacao.tipo === 'pronta' ? situacao.valor.fazendas : SEM_FAZENDAS;
  const nomes = useMemo(() => new Map(fazendas.map(({ fazendaId, nome }) => [fazendaId, nome])), [fazendas]);
  const nomeDaFazenda = useCallback((fazendaId: string) => nomes.get(fazendaId) ?? 'Fazenda', [nomes]);
  return { fazendas, nomeDaFazenda };
}
