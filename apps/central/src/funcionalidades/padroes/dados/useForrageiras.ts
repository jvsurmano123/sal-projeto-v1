import type { TabelaDeForrageirasInformada } from '@central/dominio';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { fusoDaMaxima } from './fusoDaMaxima.ts';
import { useLeitura } from './useLeitura.ts';

export function useForrageiras() {
  const { lerUsuarioDaSessao, consultarForrageiras, editarForrageiras, publicarForrageiras } = useCasosDeUso();

  const salvar = useCallback(
    async (tabela: TabelaDeForrageirasInformada) => {
      const usuario = await lerUsuarioDaSessao();
      if (!usuario.ok) return usuario;
      return editarForrageiras({ usuario: usuario.valor, tabela });
    },
    [lerUsuarioDaSessao, editarForrageiras],
  );

  const publicar = useCallback(
    async (tabela: TabelaDeForrageirasInformada) => {
      const salvo = await salvar(tabela);
      if (!salvo.ok) return salvo;
      const usuario = await lerUsuarioDaSessao();
      if (!usuario.ok) return usuario;
      return publicarForrageiras({ usuario: usuario.valor, fuso: fusoDaMaxima() });
    },
    [salvar, lerUsuarioDaSessao, publicarForrageiras],
  );

  return { ...useLeitura(consultarForrageiras), salvar, publicar };
}
