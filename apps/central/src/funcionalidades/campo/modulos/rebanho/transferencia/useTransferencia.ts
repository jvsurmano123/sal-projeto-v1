import { useState } from 'react';
import { useNavigate } from 'react-router';
import { decisaoDaTransferencia } from '@central/dominio';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { useLancarNoRebanho } from '../useLancarNoRebanho.ts';
import { useLotesDoRebanho } from '../useLotesDoRebanho.ts';
import {
  destinosDoPayload,
  ESTADO_INICIAL,
  oQueFaltaNoPasso,
  passoAnterior,
  proximoPasso,
  type EstadoDaTransferencia,
  type PassoDaTransferencia,
} from './estadoDaTransferencia.ts';

export function useTransferencia() {
  const { campo, fazendaId, online, sincronizar, perfil } = useFazendaNoCampo();
  const { lotes } = useLotesDoRebanho();
  const navegar = useNavigate();
  const lancamento = useLancarNoRebanho();
  const [estado, setEstado] = useState<EstadoDaTransferencia>(ESTADO_INICIAL);
  const origem = lotes.find(({ id }) => id === estado.loteId);
  const payload =
    origem === undefined ? undefined : { loteId: origem.id, destinos: destinosDoPayload(campo.foto, origem, estado) };
  const decisao =
    payload === undefined
      ? null
      : decisaoDaTransferencia({ pacote: campo.foto, payload, usuario: perfil.usuario, fazendaId });
  const precisaDeAprovacao = decisao === 'pode_com_aprovacao';
  const base = `/campo/${fazendaId}/rebanho`;
  const irPara = (passo: PassoDaTransferencia) => {
    setEstado({ ...estado, passo });
  };
  const salvar = () => {
    if (origem === undefined) return;
    const destinos = destinosDoPayload(campo.foto, origem, estado);
    void lancamento.enviar({ tipo: 'transferencia', payload: { loteId: origem.id, destinos } }).then((salvo) => {
      irPara('resultado');
      if (salvo !== null && online) void sincronizar();
    });
  };
  return {
    estado,
    setEstado,
    origem,
    lotes,
    lancamento,
    base,
    precisaDeAprovacao,
    decisao,
    oQueFalta: oQueFaltaNoPasso(campo.foto, origem, estado),
    voltar: () => {
      if (estado.passo === 'origem') void navegar(base);
      else irPara(passoAnterior(estado.passo));
    },
    avancar: () => {
      if (estado.passo === 'revisao') salvar();
      else irPara(proximoPasso(estado.passo));
    },
    corrigir: () => {
      lancamento.limpar();
      irPara('destino');
    },
    nova: () => {
      lancamento.limpar();
      setEstado(ESTADO_INICIAL);
    },
    concluir: () => {
      void navegar(`/campo/${fazendaId}`);
    },
  };
}
