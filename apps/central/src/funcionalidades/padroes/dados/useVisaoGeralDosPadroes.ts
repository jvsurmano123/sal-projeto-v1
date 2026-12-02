import type { ErroDeConsultarPadraoDeManejo, ErroDeLerUsuarioDaSessao, ForrageirasVigentes } from '@central/aplicacao';
import { sucesso, type DocumentoDoPadraoDeManejo, type Resultado } from '@central/dominio';

export type VisaoGeralDosPadroes = {
  readonly manejo: DocumentoDoPadraoDeManejo | null;
  readonly forrageiras: ForrageirasVigentes | null;
};
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from './useLeitura.ts';

export function useVisaoGeralDosPadroes() {
  const { lerUsuarioDaSessao, consultarPadraoDeManejo, consultarForrageiras } = useCasosDeUso();

  const ler = useCallback(async (): Promise<
    Resultado<VisaoGeralDosPadroes, ErroDeLerUsuarioDaSessao | ErroDeConsultarPadraoDeManejo>
  > => {
    const usuario = await lerUsuarioDaSessao();
    if (!usuario.ok) return usuario;
    const [manejo, forrageiras] = await Promise.all([consultarPadraoDeManejo(usuario.valor), consultarForrageiras()]);
    if (!manejo.ok) return manejo;
    return sucesso({ manejo: manejo.valor, forrageiras: forrageiras.ok ? forrageiras.valor : null });
  }, [lerUsuarioDaSessao, consultarPadraoDeManejo, consultarForrageiras]);

  return useLeitura(ler);
}
