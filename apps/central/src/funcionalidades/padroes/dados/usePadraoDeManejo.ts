import type { ErroDeConsultarPadraoDeManejo, ErroDeLerUsuarioDaSessao } from '@central/aplicacao';
import {
  criarFuso,
  ErroInterno,
  type DocumentoDoPadraoDeManejo,
  type PadraoDeManejoInformado,
  type Resultado,
} from '@central/dominio';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from './useLeitura.ts';

const FUSO_DA_MAXIMA = 'America/Cuiaba';

function fusoDaMaxima() {
  const fuso = criarFuso(FUSO_DA_MAXIMA);
  if (!fuso.ok) throw new ErroInterno(`fuso da Máxima inválido: ${FUSO_DA_MAXIMA}`);
  return fuso.valor;
}

export function usePadraoDeManejo() {
  const { lerUsuarioDaSessao, consultarPadraoDeManejo, editarPadraoDeManejo, publicarPadrao } = useCasosDeUso();

  const ler = useCallback(async (): Promise<
    Resultado<DocumentoDoPadraoDeManejo | null, ErroDeLerUsuarioDaSessao | ErroDeConsultarPadraoDeManejo>
  > => {
    const usuario = await lerUsuarioDaSessao();
    if (!usuario.ok) return usuario;
    return consultarPadraoDeManejo(usuario.valor);
  }, [lerUsuarioDaSessao, consultarPadraoDeManejo]);

  const salvar = useCallback(
    async (padrao: PadraoDeManejoInformado) => {
      const usuario = await lerUsuarioDaSessao();
      if (!usuario.ok) return usuario;
      return editarPadraoDeManejo({ usuario: usuario.valor, padrao });
    },
    [lerUsuarioDaSessao, editarPadraoDeManejo],
  );

  const publicar = useCallback(
    async (padrao: PadraoDeManejoInformado) => {
      const salvo = await salvar(padrao);
      if (!salvo.ok) return salvo;
      const usuario = await lerUsuarioDaSessao();
      if (!usuario.ok) return usuario;
      return publicarPadrao({ usuario: usuario.valor, fuso: fusoDaMaxima() });
    },
    [salvar, lerUsuarioDaSessao, publicarPadrao],
  );

  return { ...useLeitura(ler), salvar, publicar };
}
