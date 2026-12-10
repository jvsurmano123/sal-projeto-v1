import { useCallback, useMemo } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { diaDaGestao } from './hojeDaGestao.ts';
import { useLeitura } from './useLeitura.ts';

const SEM_FAZENDAS: ReadonlyArray<never> = [];

export function useFazendasDaCarteira() {
  const { consultarCarteira, gestao } = useCasosDeUso();
  const ler = useCallback(() => consultarCarteira({ hoje: diaDaGestao(gestao.hoje()) }), [consultarCarteira, gestao]);
  const { situacao } = useLeitura(ler);
  const fazendas = situacao.tipo === 'pronta' ? situacao.valor.fazendas : SEM_FAZENDAS;
  const nomes = useMemo(() => new Map(fazendas.map(({ fazendaId, nome }) => [fazendaId, nome])), [fazendas]);
  const nomeDaFazenda = useCallback((fazendaId: string) => nomes.get(fazendaId) ?? 'Fazenda', [nomes]);
  return { fazendas, nomeDaFazenda };
}
