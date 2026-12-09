import type { ErroDeConsultarPadraoDeManejo, ErroDeLerUsuarioDaSessao, ForrageirasVigentes } from '@central/aplicacao';
import { sucesso, type DocumentoDoPadraoDeManejo, type Resultado } from '@central/dominio';
import type { ResumoDosPadroesDeTabela } from '../../padroes-maxima/portas.ts';

export type VisaoGeralDosPadroes = {
  readonly manejo: DocumentoDoPadraoDeManejo | null;
  readonly forrageiras: ForrageirasVigentes | null;
  readonly tabelas: ResumoDosPadroesDeTabela | null;
};
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from './useLeitura.ts';

export function useVisaoGeralDosPadroes() {
  const { lerUsuarioDaSessao, consultarPadraoDeManejo, consultarForrageiras, padroesDeTabela } = useCasosDeUso();

  const ler = useCallback(async (): Promise<
    Resultado<VisaoGeralDosPadroes, ErroDeLerUsuarioDaSessao | ErroDeConsultarPadraoDeManejo>
  > => {
    const usuario = await lerUsuarioDaSessao();
    if (!usuario.ok) return usuario;
    const [manejo, forrageiras, tabelas] = await Promise.all([
      consultarPadraoDeManejo(usuario.valor),
      consultarForrageiras(),
      padroesDeTabela.lerResumo(),
    ]);
    if (!manejo.ok) return manejo;
    return sucesso({
      manejo: manejo.valor,
      forrageiras: forrageiras.ok ? forrageiras.valor : null,
      tabelas: tabelas.ok ? tabelas.valor : null,
    });
  }, [lerUsuarioDaSessao, consultarPadraoDeManejo, consultarForrageiras, padroesDeTabela]);

  return useLeitura(ler);
}
