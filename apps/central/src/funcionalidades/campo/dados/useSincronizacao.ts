import { useCallback, useEffect, useRef, useState } from 'react';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';
import { useEnvioDasFotos } from './useEnvioDasFotos.ts';

export type EstadoDoEnvio =
  | { readonly tipo: 'parado'; readonly ultimoEnvioEm: string | null }
  | { readonly tipo: 'enviando'; readonly ultimoEnvioEm: string | null; readonly totalNoInicio: number }
  | {
      readonly tipo: 'falhou';
      readonly ultimoEnvioEm: string | null;
      readonly motivo: 'sem_conexao' | 'falha_no_servidor';
    };

const INTERVALO_DO_ENVIO_EM_MS = 60_000;

type OrigemDoEnvio = 'pessoa' | 'automatica';

function aoComecar(anterior: EstadoDoEnvio, origem: OrigemDoEnvio, totalNoInicio: number): EstadoDoEnvio {
  if (origem === 'automatica' && anterior.tipo === 'falhou') return anterior;
  return { tipo: 'enviando', ultimoEnvioEm: anterior.ultimoEnvioEm, totalNoInicio };
}

type MotivoDaFalha = 'sem_conexao' | 'falha_no_servidor';

const aoFalhar =
  (motivo: MotivoDaFalha) =>
  ({ ultimoEnvioEm }: EstadoDoEnvio): EstadoDoEnvio => ({ tipo: 'falhou', ultimoEnvioEm, motivo });

export function useSincronizacao(fazendaId: string, pendentes: number, usuario: UsuarioParaAutorizar) {
  const { sincronizarCampo, garantirRegistroDoAparelho, conexao, agora } = useCasosDoCampo();
  const enviarFotos = useEnvioDasFotos(fazendaId, usuario.id);
  const [online, setOnline] = useState(conexao.estaOnline());
  const [semSinalDesde, setSemSinalDesde] = useState<number | null>(() => (conexao.estaOnline() ? null : agora()));
  const [envio, setEnvio] = useState<EstadoDoEnvio>({ tipo: 'parado', ultimoEnvioEm: null });
  const emAndamento = useRef(false);
  const pendentesAgora = useRef(pendentes);
  useEffect(() => {
    pendentesAgora.current = pendentes;
  }, [pendentes]);

  const executar = useCallback(
    async (origem: OrigemDoEnvio) => {
      if (emAndamento.current) return;
      emAndamento.current = true;
      const totalNoInicio = pendentesAgora.current;
      setEnvio((anterior) => aoComecar(anterior, origem, totalNoInicio));
      try {
        const resultado = await sincronizarCampo({ fazendaId, usuario });
        const semConexao = !resultado.ok && resultado.erro.codigo === 'sem_conexao';
        if (!semConexao) {
          garantirRegistroDoAparelho(usuario.id).catch(() => undefined);
          enviarFotos();
        }
        if (resultado.ok) setEnvio({ tipo: 'parado', ultimoEnvioEm: new Date(agora()).toISOString() });
        else setEnvio(aoFalhar(resultado.erro.codigo));
      } catch {
        setEnvio(aoFalhar('falha_no_servidor'));
      } finally {
        emAndamento.current = false;
      }
    },
    [sincronizarCampo, enviarFotos, garantirRegistroDoAparelho, fazendaId, usuario, agora],
  );

  const sincronizar = useCallback(() => executar('pessoa'), [executar]);

  useEffect(
    () =>
      conexao.observar(() => {
        const ligado = conexao.estaOnline();
        setOnline(ligado);
        setSemSinalDesde(ligado ? null : agora());
        if (ligado) void executar('automatica');
      }),
    [conexao, executar, agora],
  );

  useEffect(() => {
    const tentar = () => {
      if (conexao.estaOnline()) void executar('automatica');
    };
    const primeira = setTimeout(tentar, 0);
    const relogio = setInterval(tentar, INTERVALO_DO_ENVIO_EM_MS);
    return () => {
      clearTimeout(primeira);
      clearInterval(relogio);
    };
  }, [conexao, executar]);

  return { online, semSinalDesde, envio, sincronizar };
}
