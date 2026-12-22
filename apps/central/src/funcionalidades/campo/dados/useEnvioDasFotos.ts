import { useCallback, useRef } from 'react';
import { useFazendaNoCampo } from './fazendaNoCampo.tsx';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';

export function useWifiNoCampo(): boolean {
  const { online } = useFazendaNoCampo();
  const { conexao } = useCasosDoCampo();
  return online && conexao.estaEmWifi();
}

export function useEnvioDasFotos(fazendaId: string, usuarioId: string) {
  const { enviarFotosDoCampo, conexao } = useCasosDoCampo();
  const emAndamento = useRef(false);
  return useCallback(() => {
    if (emAndamento.current || !conexao.estaEmWifi()) return;
    emAndamento.current = true;
    enviarFotosDoCampo({ fazendaId, usuarioId })
      .catch(() => undefined)
      .finally(() => {
        emAndamento.current = false;
      });
  }, [enviarFotosDoCampo, conexao, fazendaId, usuarioId]);
}
