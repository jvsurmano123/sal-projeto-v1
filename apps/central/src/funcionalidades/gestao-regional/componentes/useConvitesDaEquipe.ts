import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { useLeitura } from '../../comum';
import {
  regiaoDoAlvo,
  situacaoDoConviteNaTela,
  textoDaRecusaDoConvite,
  type ConviteDaEquipeMaxima,
} from './convitesDaEquipeMaxima.ts';
import type { PedidoDoConviteDaEquipe } from './GavetaDoConvite.tsx';
import type { ConviteEnviado } from './LinkDoConviteDaEquipe.tsx';

export type EstadoDoConviteDaEquipe =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'enviando'; readonly conviteId: string | null }
  | { readonly tipo: 'enviado'; readonly enviado: ConviteEnviado }
  | { readonly tipo: 'cancelado'; readonly nome: string }
  | { readonly tipo: 'recusado'; readonly conviteId: string | null; readonly texto: string };

type Envio = {
  readonly nome: string;
  readonly email: string;
  readonly papel: PedidoDoConviteDaEquipe['papel'];
  readonly regiaoId: string | null;
  readonly acao: ConviteEnviado['acao'];
  readonly conviteId: string | null;
};

export function useConvitesDaEquipe() {
  const { acesso, gestao, agora } = useCasosDeUso();
  const leitura = useLeitura(useCallback(() => acesso.convites.listarDaMaxima(), [acesso]));
  const [estado, setEstado] = useState<EstadoDoConviteDaEquipe>({ tipo: 'parado' });

  const convidar = async (envio: Envio) => {
    const criado = await acesso.convites.criar({
      id: gestao.novoId(),
      nome: envio.nome.trim(),
      email: envio.email.trim(),
      alvo: { tipo: 'maxima', papel: envio.papel, regiaoId: envio.regiaoId },
    });
    if (!criado.ok) {
      setEstado({ tipo: 'recusado', conviteId: envio.conviteId, texto: textoDaRecusaDoConvite(criado.erro.codigo) });
      return 'recusado' as const;
    }
    setEstado({ tipo: 'enviado', enviado: { convite: criado.valor, nome: envio.nome.trim(), acao: envio.acao } });
    leitura.atualizar();
    return 'enviado' as const;
  };

  const criar = async (pedido: PedidoDoConviteDaEquipe) => {
    setEstado({ tipo: 'enviando', conviteId: null });
    const regiaoId = regiaoDoAlvo(pedido.papel, pedido.regiaoId);
    return convidar({ ...pedido, regiaoId, acao: 'criado', conviteId: null });
  };

  const revogarSePendente = async (convite: ConviteDaEquipeMaxima) => {
    if (situacaoDoConviteNaTela(convite, agora()) !== 'pendente') return 'livre' as const;
    const revogado = await acesso.convites.revogar({ id: convite.id, versao: convite.versao });
    if (revogado.ok) return 'livre' as const;
    setEstado({ tipo: 'recusado', conviteId: convite.id, texto: textoDaRecusaDoConvite(revogado.erro.codigo) });
    return 'recusado' as const;
  };

  const reenviar = async (convite: ConviteDaEquipeMaxima) => {
    setEstado({ tipo: 'enviando', conviteId: convite.id });
    const reenvio = await convidar({ ...convite, ...convite.alvo, acao: 'reenviado', conviteId: convite.id });
    if (reenvio !== 'enviado' || situacaoDoConviteNaTela(convite, agora()) !== 'pendente') return;
    await acesso.convites.revogar({ id: convite.id, versao: convite.versao });
    leitura.atualizar();
  };

  const cancelar = async (convite: ConviteDaEquipeMaxima) => {
    setEstado({ tipo: 'enviando', conviteId: convite.id });
    if ((await revogarSePendente(convite)) === 'recusado') return;
    setEstado({ tipo: 'cancelado', nome: convite.nome });
    leitura.atualizar();
  };

  return {
    leitura,
    estado,
    agora,
    limpar: () => {
      setEstado({ tipo: 'parado' });
    },
    criar,
    reenviar: (convite: ConviteDaEquipeMaxima) => void reenviar(convite),
    cancelar: (convite: ConviteDaEquipeMaxima) => void cancelar(convite),
  };
}
