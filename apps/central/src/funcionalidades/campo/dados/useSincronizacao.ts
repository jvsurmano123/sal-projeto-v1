import { useCallback, useEffect, useRef, useState } from 'react';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';

export type EstadoDoEnvio =
  | { readonly tipo: 'parado'; readonly ultimoEnvioEm: string | null }
  | { readonly tipo: 'enviando'; readonly ultimoEnvioEm: string | null; readonly totalNoInicio: number }
  | {
      readonly tipo: 'falhou';
      readonly ultimoEnvioEm: string | null;
      readonly motivo: 'sem_conexao' | 'falha_no_servidor';
    };

const INTERVALO_DO_ENVIO_EM_MS = 60_000;

export function useSincronizacao(fazendaId: string, pendentes: number, usuario: UsuarioParaAutorizar) {
  const { sincronizarCampo, enviarFotosDoCampo, garantirRegistroDoAparelho, conexao, agora } = useCasosDoCampo();
  const [online, setOnline] = useState(conexao.estaOnline());
  const [semSinalDesde, setSemSinalDesde] = useState<number | null>(() => (conexao.estaOnline() ? null : agora()));
  const [envio, setEnvio] = useState<EstadoDoEnvio>({ tipo: 'parado', ultimoEnvioEm: null });
  const emAndamento = useRef(false);
  const pendentesAgora = useRef(pendentes);
  useEffect(() => {
    pendentesAgora.current = pendentes;
  }, [pendentes]);

  const sincronizar = useCallback(async () => {
    if (emAndamento.current) return;
    emAndamento.current = true;
    const totalNoInicio = pendentesAgora.current;
    setEnvio((anterior) => ({ tipo: 'enviando', ultimoEnvioEm: anterior.ultimoEnvioEm, totalNoInicio }));
    try {
      const resultado = await sincronizarCampo({ fazendaId, usuario });
      const semConexao = !resultado.ok && resultado.erro.codigo === 'sem_conexao';
      if (!semConexao) {
        garantirRegistroDoAparelho(usuario.id).catch(() => undefined);
        if (conexao.estaEmWifi()) await enviarFotosDoCampo({ fazendaId, usuarioId: usuario.id });
      }
      setEnvio((anterior) =>
        resultado.ok
          ? { tipo: 'parado', ultimoEnvioEm: new Date(agora()).toISOString() }
          : { tipo: 'falhou', ultimoEnvioEm: anterior.ultimoEnvioEm, motivo: resultado.erro.codigo },
      );
    } catch {
      setEnvio((anterior) => ({
        tipo: 'falhou',
        ultimoEnvioEm: anterior.ultimoEnvioEm,
        motivo: 'falha_no_servidor',
      }));
    } finally {
      emAndamento.current = false;
    }
  }, [sincronizarCampo, enviarFotosDoCampo, garantirRegistroDoAparelho, conexao, fazendaId, usuario, agora]);

  useEffect(
    () =>
      conexao.observar(() => {
        const ligado = conexao.estaOnline();
        setOnline(ligado);
        setSemSinalDesde(ligado ? null : agora());
        if (ligado) void sincronizar();
      }),
    [conexao, sincronizar, agora],
  );

  useEffect(() => {
    const tentar = () => {
      if (conexao.estaOnline()) void sincronizar();
    };
    const primeira = setTimeout(tentar, 0);
    const relogio = setInterval(tentar, INTERVALO_DO_ENVIO_EM_MS);
    return () => {
      clearTimeout(primeira);
      clearInterval(relogio);
    };
  }, [conexao, sincronizar]);

  return { online, semSinalDesde, envio, sincronizar };
}
