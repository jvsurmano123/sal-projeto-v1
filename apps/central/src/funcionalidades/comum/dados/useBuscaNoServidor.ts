import { termoDaBuscaNaCentral, type Resultado } from '@central/dominio';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useEstaOnline } from './useEstaOnline.ts';
import type { ErroDaLeitura } from './useLeitura.ts';

export type PaginaDaBusca<R> = {
  readonly resultados: ReadonlyArray<R>;
  readonly total: number;
  readonly exemplo: boolean;
};

export type BuscarPagina<R> = (
  termo: string,
  deslocamento: number,
) => Promise<Resultado<PaginaDaBusca<R>, ErroDaLeitura>>;

export type MaisDaBusca =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'falhou'; readonly erro: ErroDaLeitura };

export type SituacaoDaBusca<R> =
  | { readonly tipo: 'curta' }
  | { readonly tipo: 'sem_internet' }
  | { readonly tipo: 'buscando' }
  | { readonly tipo: 'falhou'; readonly erro: ErroDaLeitura }
  | { readonly tipo: 'pronta'; readonly pagina: PaginaDaBusca<R>; readonly mais: MaisDaBusca };

type Pedido<R> = { readonly termo: string; readonly buscar: BuscarPagina<R>; readonly tentativa: number };

type Guardada<R> = { readonly pedido: Pedido<R>; readonly situacao: SituacaoDaBusca<R> };

export type BuscaNoServidor<R> = {
  readonly termo: string | null;
  readonly situacao: SituacaoDaBusca<R>;
  readonly carregarMais: () => void;
  readonly tentarDeNovo: () => void;
};

export const ESPERA_DA_DIGITACAO_MS = 300;

const PARADO: MaisDaBusca = { tipo: 'parado' };

function juntar<R>(antes: PaginaDaBusca<R>, depois: PaginaDaBusca<R>): PaginaDaBusca<R> {
  const resultados = [...antes.resultados, ...depois.resultados];
  const total = depois.resultados.length === 0 ? resultados.length : Math.max(depois.total, resultados.length);
  return { ...depois, resultados, total };
}

export function useBuscaNoServidor<R>(buscar: BuscarPagina<R>, texto: string): BuscaNoServidor<R> {
  const online = useEstaOnline();
  const termo = termoDaBuscaNaCentral(texto);
  const [tentativa, setTentativa] = useState(0);
  const [guardada, setGuardada] = useState<Guardada<R> | null>(null);
  const pedido = useMemo<Pedido<R> | null>(
    () => (termo === null ? null : { termo, buscar, tentativa }),
    [termo, buscar, tentativa],
  );

  useEffect(() => {
    if (pedido === null || !online) return undefined;
    let ativo = true;
    const espera = setTimeout(() => {
      void pedido.buscar(pedido.termo, 0).then((resultado) => {
        if (!ativo) return;
        setGuardada({
          pedido,
          situacao: resultado.ok
            ? { tipo: 'pronta', pagina: resultado.valor, mais: PARADO }
            : { tipo: 'falhou', erro: resultado.erro },
        });
      });
    }, ESPERA_DA_DIGITACAO_MS);
    return () => {
      ativo = false;
      clearTimeout(espera);
    };
  }, [pedido, online]);

  const carregarMais = useCallback(() => {
    if (pedido === null || guardada === null || guardada.pedido !== pedido) return;
    const { situacao } = guardada;
    if (situacao.tipo !== 'pronta' || situacao.mais.tipo === 'carregando') return;
    const { pagina } = situacao;
    if (pagina.resultados.length >= pagina.total) return;
    setGuardada({ pedido, situacao: { tipo: 'pronta', pagina, mais: { tipo: 'carregando' } } });
    void pedido.buscar(pedido.termo, pagina.resultados.length).then((resultado) => {
      setGuardada((atual) => {
        if (atual?.pedido !== pedido) return atual;
        return {
          pedido,
          situacao: resultado.ok
            ? { tipo: 'pronta', pagina: juntar(pagina, resultado.valor), mais: PARADO }
            : { tipo: 'pronta', pagina, mais: { tipo: 'falhou', erro: resultado.erro } },
        };
      });
    });
  }, [pedido, guardada]);

  const tentarDeNovo = useCallback(() => {
    setTentativa((anterior) => anterior + 1);
  }, []);

  const situacao = ((): SituacaoDaBusca<R> => {
    if (!online) return { tipo: 'sem_internet' };
    if (pedido === null) return { tipo: 'curta' };
    return guardada?.pedido === pedido ? guardada.situacao : { tipo: 'buscando' };
  })();

  return { termo, situacao, carregarMais, tentarDeNovo };
}
