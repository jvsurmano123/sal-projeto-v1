import type { Carteira, ErroDaCarteira } from '@central/aplicacao';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { diaDaGestao } from '../../comum/dados/hojeDaGestao.ts';

export type LeituraDaCarteira =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'falhou'; readonly erro: ErroDaCarteira }
  | { readonly tipo: 'pronta'; readonly carteira: Carteira };

type CarteiraDaSessao = {
  readonly leitura: LeituraDaCarteira;
  readonly tentarDeNovo: () => void;
};

const ContextoDaCarteira = createContext<CarteiraDaSessao | null>(null);

export function ProvedorDaCarteira({ children }: { readonly children: ReactNode }) {
  const { consultarCarteira, gestao } = useCasosDeUso();
  const [leitura, setLeitura] = useState<LeituraDaCarteira>({ tipo: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    void consultarCarteira({ hoje: diaDaGestao(gestao.hoje()) }).then((resultado) => {
      if (!ativo) return;
      setLeitura(
        resultado.ok ? { tipo: 'pronta', carteira: resultado.valor } : { tipo: 'falhou', erro: resultado.erro },
      );
    });
    return () => {
      ativo = false;
    };
  }, [consultarCarteira, gestao, tentativa]);

  const tentarDeNovo = () => {
    setLeitura({ tipo: 'carregando' });
    setTentativa((anterior) => anterior + 1);
  };

  return <ContextoDaCarteira value={{ leitura, tentarDeNovo }}>{children}</ContextoDaCarteira>;
}

export function useCarteira(): CarteiraDaSessao {
  const carteira = use(ContextoDaCarteira);
  if (carteira === null) throw new Error('useCarteira precisa estar dentro do ProvedorDaCarteira.');
  return carteira;
}
