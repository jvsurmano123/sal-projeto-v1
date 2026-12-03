import type { DadosDaTela, FalhaDeConexao, LeitorDaTela } from '@central/aplicacao';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';

export type EstadoDosDados<T> =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'falhou'; readonly erro: FalhaDeConexao }
  | ({ readonly tipo: 'pronta' } & DadosDaTela<T>);

export type LeituraDaTela<T> = {
  readonly fazendaId: string;
  readonly estado: EstadoDosDados<T>;
  readonly tentarDeNovo: () => void;
};

export function useDadosDaTela<T>(ler: LeitorDaTela<T>): LeituraDaTela<T> {
  const { fazendaId = '' } = useParams();
  const [lida, setLida] = useState<{ readonly fazendaId: string; readonly estado: EstadoDosDados<T> }>();
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    void ler(fazendaId).then((resultado) => {
      if (!ativo) return;
      const estado: EstadoDosDados<T> = resultado.ok
        ? { tipo: 'pronta', ...resultado.valor }
        : { tipo: 'falhou', erro: resultado.erro };
      setLida({ fazendaId, estado });
    });
    return () => {
      ativo = false;
    };
  }, [ler, fazendaId, tentativa]);

  const tentarDeNovo = useCallback(() => {
    setLida(undefined);
    setTentativa((anterior) => anterior + 1);
  }, []);

  return {
    fazendaId,
    estado: lida?.fazendaId === fazendaId ? lida.estado : { tipo: 'carregando' },
    tentarDeNovo,
  };
}
