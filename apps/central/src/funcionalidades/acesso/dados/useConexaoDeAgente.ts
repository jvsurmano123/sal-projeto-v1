import type { AppDeIa, DecisaoDaConexao, FalhaDaConexaoDeAgente, PedidoDeConexao } from '@central/aplicacao';
import { useCallback, useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type EstadoDaConexao =
  | { readonly tipo: 'abrindo' }
  | { readonly tipo: 'falhou'; readonly texto: string }
  | {
      readonly tipo: 'perguntando';
      readonly app: AppDeIa;
      readonly retorno: string;
      readonly decidindo: DecisaoDaConexao | null;
    }
  | { readonly tipo: 'voltando'; readonly destino: string; readonly decisao: DecisaoDaConexao };

const TEXTO_DA_FALHA: Readonly<Record<FalhaDaConexaoDeAgente['codigo'], string>> = {
  pedido_vencido: 'Este pedido de conexão venceu ou já foi usado. Volte ao app de IA e peça para conectar de novo.',
  segundo_fator_pendente: 'Confirme o código do app autenticador e abra o pedido de novo.',
  sem_sessao: 'A sessão terminou. Entre de novo e volte ao app de IA para conectar.',
  sem_conexao: 'Sem sinal: nada foi conectado. Tente de novo quando conectar.',
  falha_no_servidor: 'O servidor não respondeu: nada foi conectado. Tente de novo.',
};

export function textoDaFalhaDaConexao(falha: FalhaDaConexaoDeAgente): string {
  return TEXTO_DA_FALHA[falha.codigo];
}

const PEDIDO_SEM_NUMERO: EstadoDaConexao = {
  tipo: 'falhou',
  texto: 'O link não trouxe o pedido de conexão. Volte ao app de IA e peça para conectar de novo.',
};

function aposAbrir(pedido: PedidoDeConexao): EstadoDaConexao {
  return pedido.tipo === 'ja_aprovado'
    ? { tipo: 'voltando', destino: pedido.destino, decisao: 'aprovar' }
    : { tipo: 'perguntando', app: pedido.app, retorno: pedido.retorno, decidindo: null };
}

export function useConexaoDeAgente(autorizacaoId: string | null, irPara: (destino: string) => void) {
  const { abrirPedidoDeConexao, acesso } = useCasosDeUso();
  const [estado, setEstado] = useState<EstadoDaConexao>(() =>
    autorizacaoId === null ? PEDIDO_SEM_NUMERO : { tipo: 'abrindo' },
  );

  useEffect(() => {
    if (autorizacaoId === null) return;
    let ativo = true;
    void abrirPedidoDeConexao(autorizacaoId).then((aberto) => {
      if (!ativo) return;
      setEstado(aberto.ok ? aposAbrir(aberto.valor) : { tipo: 'falhou', texto: textoDaFalhaDaConexao(aberto.erro) });
    });
    return () => {
      ativo = false;
    };
  }, [abrirPedidoDeConexao, autorizacaoId]);

  useEffect(() => {
    if (estado.tipo === 'voltando') irPara(estado.destino);
  }, [estado, irPara]);

  const decidir = useCallback(
    (decisao: DecisaoDaConexao) => {
      if (autorizacaoId === null || estado.tipo !== 'perguntando') return;
      setEstado({ ...estado, decidindo: decisao });
      void acesso.pedidosDeConexao.decidir(autorizacaoId, decisao).then((decidido) => {
        setEstado(
          decidido.ok
            ? { tipo: 'voltando', destino: decidido.valor, decisao }
            : { tipo: 'falhou', texto: textoDaFalhaDaConexao(decidido.erro) },
        );
      });
    },
    [acesso, autorizacaoId, estado],
  );

  return { estado, decidir };
}
