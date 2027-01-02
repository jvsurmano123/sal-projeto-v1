import type { PayloadsDoCampo } from '@central/dominio';
import { useRef, useState } from 'react';
import { useFotoDoLancamento, type GuardaDaFoto } from '../../componentes/useFotoDoLancamento.ts';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { useLancar } from '../rotina/compartilhado/useLancar.ts';

export type RespostaSemFoto = Omit<PayloadsDoCampo['roteiro_item'], 'quantidadeDeFotos'>;

type Reserva = { readonly eventoId: string; readonly jpegBase64: string; readonly guardada: boolean };

function comAFotoGuardadaDepois(resposta: RespostaSemFoto): PayloadsDoCampo['roteiro_item'] {
  return { ...resposta, em: new Date(Date.parse(resposta.em) + 1).toISOString(), quantidadeDeFotos: 1 };
}

export function useRespostaComFoto(rascunho: GuardaDaFoto) {
  const { gerarId } = useCasosDoCampo();
  const { estado, enviar, reiniciar } = useLancar();
  const foto = useFotoDoLancamento(rascunho);
  const reserva = useRef<Reserva | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function reservar(jpegBase64: string): Promise<Reserva> {
    const anterior = reserva.current?.jpegBase64 === jpegBase64 ? reserva.current : null;
    if (anterior?.guardada === true) return anterior;
    const eventoId = anterior?.eventoId ?? gerarId();
    const guardada = await foto.guardarPara(eventoId);
    reserva.current = { eventoId, jpegBase64, guardada };
    return reserva.current;
  }

  async function gravar(resposta: RespostaSemFoto): Promise<boolean> {
    const reservada = foto.foto === null ? null : await reservar(foto.foto);
    const quantidadeDeFotos = reservada?.guardada === true ? 1 : 0;
    const id = await enviar({ tipo: 'roteiro_item', payload: { ...resposta, quantidadeDeFotos } }, reservada?.eventoId);
    if (id === null) return false;
    if (reservada?.guardada === false)
      foto.avisarQueNaoFicou(id, () => {
        void enviar({ tipo: 'roteiro_item', payload: comAFotoGuardadaDepois(resposta) });
      });
    reserva.current = null;
    foto.escolher(null);
    return true;
  }

  async function responder(resposta: RespostaSemFoto): Promise<boolean> {
    setGuardando(true);
    const gravou = await gravar(resposta);
    setGuardando(false);
    return gravou;
  }

  return { estado, foto, reiniciar, responder, salvando: guardando || estado.tipo === 'salvando' };
}
