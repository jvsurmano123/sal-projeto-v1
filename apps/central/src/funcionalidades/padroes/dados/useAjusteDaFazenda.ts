import type {
  ErroDeConsultarPadraoDeManejoDaFazenda,
  ErroDeLerUsuarioDaSessao,
  PadraoDeManejoDaFazenda,
} from '@central/aplicacao';
import type { AjusteLocalDaFazenda, Resultado } from '@central/dominio';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from './useLeitura.ts';

export function useAjusteDaFazenda(fazendaId: string) {
  const { lerUsuarioDaSessao, consultarPadraoDeManejoDaFazenda, ajustarPadraoDaFazenda } = useCasosDeUso();

  const ler = useCallback(async (): Promise<
    Resultado<PadraoDeManejoDaFazenda, ErroDeLerUsuarioDaSessao | ErroDeConsultarPadraoDeManejoDaFazenda>
  > => {
    const usuario = await lerUsuarioDaSessao();
    if (!usuario.ok) return usuario;
    return consultarPadraoDeManejoDaFazenda({ usuario: usuario.valor, fazendaId });
  }, [lerUsuarioDaSessao, consultarPadraoDeManejoDaFazenda, fazendaId]);

  const ajustar = useCallback(
    async (ajuste: AjusteLocalDaFazenda) => {
      const usuario = await lerUsuarioDaSessao();
      if (!usuario.ok) return usuario;
      return ajustarPadraoDaFazenda({ usuario: usuario.valor, fazendaId, ajuste });
    },
    [lerUsuarioDaSessao, ajustarPadraoDaFazenda, fazendaId],
  );

  return { ...useLeitura(ler), ajustar };
}
