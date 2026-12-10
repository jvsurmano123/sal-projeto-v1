import { useCallback, useState } from 'react';
import {
  gravarAprovacaoDoDocumento,
  lerAprovacaoDoDocumento,
  type AcaoDaAprovacao,
  type AprovacaoNaTela,
  type PedidoDaAprovacaoNaTela,
} from '../../../plataforma/leitura/aprovacaoDoDocumento';

export type { AcaoDaAprovacao, AprovacaoNaTela, PedidoDaAprovacaoNaTela };

export type EstadoDaAprovacao =
  | { readonly tipo: 'ocioso' }
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'pronto'; readonly aprovacao: AprovacaoNaTela | null }
  | { readonly tipo: 'falhou'; readonly codigo: string };

export function useAprovacaoDoDocumento(pedido: PedidoDaAprovacaoNaTela) {
  const [estado, setEstado] = useState<EstadoDaAprovacao>({ tipo: 'ocioso' });

  const carregar = useCallback(async () => {
    setEstado({ tipo: 'carregando' });
    const lida = await lerAprovacaoDoDocumento(pedido);
    setEstado(lida.ok ? { tipo: 'pronto', aprovacao: lida.valor } : { tipo: 'falhou', codigo: lida.erro.codigo });
  }, [pedido]);

  const agir = useCallback(
    async (acao: AcaoDaAprovacao, comentario: string | null) => {
      setEstado({ tipo: 'carregando' });
      const gravada = await gravarAprovacaoDoDocumento({ ...pedido, acao, comentario });
      if (!gravada.ok) {
        setEstado({ tipo: 'falhou', codigo: gravada.erro.codigo });
        return;
      }
      const lida = await lerAprovacaoDoDocumento(pedido);
      setEstado(lida.ok ? { tipo: 'pronto', aprovacao: lida.valor } : { tipo: 'falhou', codigo: lida.erro.codigo });
    },
    [pedido],
  );

  return { estado, carregar, agir };
}
