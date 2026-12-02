import type { ErroDeAbrirFazenda, FazendaAberta } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type LeituraDaFazenda =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'falhou'; readonly erro: ErroDeAbrirFazenda }
  | { readonly tipo: 'pronta'; readonly aberta: FazendaAberta };

export function useFazendaDaCarteira(fazendaId: string) {
  const { abrirFazendaDaCarteira } = useCasosDeUso();
  const [leitura, setLeitura] = useState<LeituraDaFazenda & { readonly fazendaId: string }>({
    tipo: 'carregando',
    fazendaId,
  });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    void abrirFazendaDaCarteira(fazendaId).then((resultado) => {
      if (!ativo) return;
      setLeitura(
        resultado.ok
          ? { tipo: 'pronta', aberta: resultado.valor, fazendaId }
          : { tipo: 'falhou', erro: resultado.erro, fazendaId },
      );
    });
    return () => {
      ativo = false;
    };
  }, [abrirFazendaDaCarteira, fazendaId, tentativa]);

  return {
    leitura: leitura.fazendaId === fazendaId ? leitura : ({ tipo: 'carregando' } as const),
    tentarDeNovo: () => {
      setLeitura({ tipo: 'carregando', fazendaId });
      setTentativa((anterior) => anterior + 1);
    },
  };
}
