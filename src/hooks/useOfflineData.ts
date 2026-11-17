import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { cacheOfflineData, getCachedData } from '../lib/CacheEngine';
import { buscarTodasAsPaginas } from '../lib/buscarTodasAsPaginas';
import type { Escopo } from '../lib/bancoLocal';

/**
 * Leitura no banco local (pacote de campo) usada quando o servidor falha ou
 * o aparelho está offline. Só para conjuntos que vêm no pacote.
 */
export interface FonteLocal<T> {
  /** Escopo do perfil logado (`useEscopo`); `null` = sem banco local. */
  escopo: Escopo | null;
  /** Lê, filtra, ordena e monta os joins a partir das tabelas locais. */
  ler: (escopo: Escopo) => Promise<T[]>;
}

/** Erro de leitura (do supabase ou de rede), sempre com `message`. */
export interface ErroDeDados {
  message: string;
  name?: string;
  code?: string;
}

function paraErroDeDados(err: unknown): ErroDeDados {
  if (err && typeof err === 'object' && typeof (err as { message?: unknown }).message === 'string') {
    return err as ErroDeDados;
  }
  return { message: String(err) };
}

/** De onde veio o `data` que a tela está mostrando. */
export type OrigemDados = 'servidor' | 'cache' | 'local' | null;

interface UseOfflineDataOptions<T> {
  key: string;
  tableName: string;
  select?: string;
  // Filtro do PostgREST: o tipo do builder do supabase-js é genérico demais para tipar aqui.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  filter?: (query: any) => any;
  dependencies?: unknown[];
  staleTime?: number;
  enabled?: boolean;
  /**
   * Com `local`, o hook NÃO usa o CacheEngine: online lê do servidor; se o
   * servidor falhar ou estiver offline, lê do banco local (pacote de campo).
   */
  local?: FonteLocal<T>;
}

const DEFAULT_STALE_TIME = 24 * 60 * 60 * 1000; // 24 hours

/** Referência estável para "sem dados" (evita re-render em cadeia nos useMemo). */
const SEM_DADOS: never[] = [];

interface EstadoDados<T> {
  /** Chave a que estes dados pertencem. Dado de outra chave nunca é mostrado. */
  chave: string;
  data: T[];
  origem: OrigemDados;
}

export function useOfflineData<T>({
  key,
  tableName,
  select = '*',
  filter,
  dependencies = [],
  staleTime = DEFAULT_STALE_TIME,
  enabled = true,
  local,
}: UseOfflineDataOptions<T>) {
  const [estado, setEstado] = useState<EstadoDados<T>>({ chave: key, data: SEM_DADOS, origem: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErroDeDados | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isStale, setIsStale] = useState(false);
  const [cacheAge, setCacheAge] = useState<number | null>(null);
  const [cacheVersion, setCacheVersion] = useState<number>(0);
  const staleTimeRef = useRef(staleTime);
  staleTimeRef.current = staleTime;
  const fetchDataRef = useRef<((isRefreshing?: boolean) => Promise<void>) | undefined>(undefined);
  /** Chave atual: respostas que chegam depois de trocar de chave são descartadas. */
  const chaveAtualRef = useRef(key);
  chaveAtualRef.current = key;
  /** Último estado mostrado (para não trocar dado bom do servidor por vazio). */
  const estadoRef = useRef(estado);
  estadoRef.current = estado;

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      // Reconectou: busca dados frescos do servidor
      fetchDataRef.current?.(true);
    };
    const handleOffline = () => {
      setIsOffline(true);
      setIsStale(true);
    };
    // Após a fila offline ser sincronizada, re-busca para exibir os dados
    // recém-enviados ao servidor (evita "sumir" da UI).
    const handleDataSynced = () => {
      if (navigator.onLine) fetchDataRef.current?.(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('app:data-synced', handleDataSynced);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('app:data-synced', handleDataSynced);
    };
  }, []);

  const buscarNoServidor = async (): Promise<T[]> => {
    const montarConsulta = () => {
      let query = supabase.from(tableName).select(select);
      if (filter) {
        query = filter(query);
      }
      return query;
    };

    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), 15000);
    try {
      const consultaComLimite = (montarConsulta() as unknown as { url?: URL }).url?.searchParams.has('limit') ?? false;
      if (consultaComLimite) {
        // O `filter` já limita (`.limit(n)`): uma requisição só, como antes.
        const { data, error: remoteError } = await montarConsulta().abortSignal(abortController.signal);
        if (remoteError) throw remoteError;
        return (data ?? []) as T[];
      }
      // Sem limite explícito: pagina para não perder linhas além das 1000 do PostgREST.
      return await buscarTodasAsPaginas<T>((de, ate) =>
        montarConsulta().order('id', { ascending: true }).range(de, ate).abortSignal(abortController.signal),
      );
    } finally {
      clearTimeout(timeoutId);
    }
  };

  /** Servidor online; banco local quando o servidor falha ou está offline. */
  const fetchComBancoLocal = async (fonte: FonteLocal<T>, chave: string, isRefreshing: boolean) => {
    const vigente = () => chaveAtualRef.current === chave;
    if (!isRefreshing) setLoading(true);
    setError(null);
    setCacheAge(null);

    /** `true` se conseguiu mostrar as linhas do aparelho. */
    const lerLocal = async (): Promise<boolean> => {
      if (!fonte.escopo) return false;
      const linhas = await fonte.ler(fonte.escopo);
      if (!vigente()) return false;
      setEstado({ chave, data: linhas, origem: 'local' });
      setIsStale(true);
      return true;
    };

    let erroDoServidor: unknown = null;
    try {
      if (navigator.onLine) {
        try {
          const remoto = await buscarNoServidor();
          if (!vigente()) return;
          setEstado({ chave, data: remoto, origem: 'servidor' });
          setIsStale(false);
          return;
        } catch (err) {
          if (!vigente()) return;
          console.error(`Error fetching ${tableName}:`, err);
          erroDoServidor = err;
          // Erro não troca dado bom do servidor (já na tela) pelo do aparelho,
          // nem vira tela de erro por cima dele: só fica no log.
          const atual = estadoRef.current;
          if (atual.chave === chave && atual.origem === 'servidor') return;
        }
      }
      // Com as linhas do aparelho na tela não há erro a mostrar: a tela avisa
      // que os dados são do aparelho (`origem === 'local'`).
      const mostrouLocal = await lerLocal();
      if (!mostrouLocal && erroDoServidor && vigente()) setError(paraErroDeDados(erroDoServidor));
    } catch (err) {
      if (!vigente()) return;
      console.error(`Error reading local ${tableName}:`, err);
      setError(paraErroDeDados(erroDoServidor ?? err));
    } finally {
      if (vigente()) setLoading(false);
    }
  };

  const fetchData = async (isRefreshing = false) => {
    const chave = key;
    if (local) return fetchComBancoLocal(local, chave, isRefreshing);

    const vigente = () => chaveAtualRef.current === chave;
    if (!isRefreshing) setLoading(true);
    setError(null);
    try {
      // Usa CacheEngine unificado em vez de prefixo próprio
      const cached = await getCachedData<{ data: T[]; cachedAt: number }>(chave);
      if (!vigente()) return;

      if (cached && cached.data) {
        setEstado({ chave, data: cached.data, origem: 'cache' });
        const age = Date.now() - cached.cachedAt;
        setCacheAge(age);
        setIsStale(age > staleTimeRef.current);
        if (isRefreshing) {
          // Atualiza version a partir do metadata do CacheEngine
          const allMeta = await (await import('../lib/CacheEngine')).getAllCachedMetadata();
          const meta = allMeta.find((m) => m.compoundKey === chave);
          if (meta && vigente()) setCacheVersion(meta.version);
        }
        if (!isRefreshing) setLoading(false);
      } else {
        setIsStale(true);
        setCacheAge(null);
      }

      if (navigator.onLine) {
        const remoteData = await buscarNoServidor();
        if (!vigente()) return;

        // Só grava no cache depois de TODAS as páginas virem sem erro:
        // um erro de consulta nunca substitui o cache bom.
        const cacheEntry = {
          data: remoteData,
          cachedAt: Date.now(),
        };
        try {
          // CacheEngine gerencia version incrementando automaticamente
          await cacheOfflineData(chave, cacheEntry, { ttl: staleTimeRef.current });
          // Pega version atualizada
          const allMeta = await (await import('../lib/CacheEngine')).getAllCachedMetadata();
          const meta = allMeta.find((m) => m.compoundKey === chave);
          if (meta && vigente()) setCacheVersion(meta.version);
        } catch (cacheErr) {
          console.warn('Failed to cache data:', cacheErr);
        }
        if (!vigente()) return;
        setEstado({ chave, data: remoteData, origem: 'servidor' });
        setIsStale(false);
        setCacheAge(0);
      }
    } catch (err) {
      if ((err as { name?: string } | null)?.name === 'AbortError') return;
      if (!vigente()) return;
      console.error(`Error fetching ${tableName}:`, err);
      setError(paraErroDeDados(err));

      // Fallback: tenta cache novamente depois do erro
      const cached = await getCachedData<{ data: T[] }>(chave);
      if (cached?.data && vigente()) {
        setEstado({ chave, data: cached.data, origem: 'cache' });
        setIsStale(true);
      }
    } finally {
      if (vigente()) setLoading(false);
    }
  };

  fetchDataRef.current = fetchData;

  const chaveDoUltimoEfeitoRef = useRef(key);
  useEffect(() => {
    // Troca de chave (fazenda, perfil, filtro): zera o estado da chave anterior
    // antes de ler o cache novo, para nunca mostrar dado de outra fazenda.
    if (chaveDoUltimoEfeitoRef.current !== key) {
      chaveDoUltimoEfeitoRef.current = key;
      setEstado({ chave: key, data: SEM_DADOS, origem: null });
      setCacheAge(null);
      setCacheVersion(0);
      setIsStale(false);
      setError(null);
    }
    if (enabled) {
      fetchData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, ...dependencies]);

  // Mesmo no render logo após a troca de chave (antes do efeito), o dado antigo não aparece.
  const daChaveAtual = estado.chave === key;

  return {
    data: daChaveAtual ? estado.data : (SEM_DADOS as T[]),
    loading: daChaveAtual ? loading : enabled,
    error,
    isOffline,
    isStale,
    cacheAge,
    cacheVersion,
    /** `local` = banco do aparelho (pacote de campo); `cache` = CacheEngine. */
    origem: daChaveAtual ? estado.origem : null,
    refresh: () => fetchData(true),
  };
}
