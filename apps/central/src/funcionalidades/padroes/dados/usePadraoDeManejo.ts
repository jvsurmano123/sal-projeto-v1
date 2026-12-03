import type { ErroDeConsultarPadraoDeManejo, ErroDeLerUsuarioDaSessao } from '@central/aplicacao';
import type { DocumentoDoPadraoDeManejo, PadraoDeManejoInformado, Resultado } from '@central/dominio';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { fusoDaMaxima } from './fusoDaMaxima.ts';
import { useLeitura } from './useLeitura.ts';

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
