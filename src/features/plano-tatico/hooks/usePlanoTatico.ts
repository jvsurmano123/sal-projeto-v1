/**
 * Leitura e escrita do Plano tático.
 *
 * Leitura local-first (como `useConfinement`): online, o servidor filtrado pela
 * fazenda; sem rede ou com o servidor fora do ar, o banco do aparelho (pacote
 * de campo). As chaves levam a fazenda e o usuário: nunca mistura fazendas.
 *
 * Escrita SÓ ONLINE, direto no Supabase (ver `services/planoTaticoService.ts`).
 * Depois de gravar, recarrega sistemas e entradas e atualiza o pacote do aparelho.
 */
import { useCallback, useMemo } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { useEscopo } from '@/hooks/useBancoLocal';
import { lerTabela, ordenarPorNome } from '@/lib/bancoLocal';
import { atualizarPacoteDeCampo } from '@/lib/pacoteDeCampo';
import { semEscopo } from '@/lib/gestaoLocal';
import { podeEditarPlanoTatico } from '@/features/auth/permissoes';
import type { Profile, Retiro } from '@/types';
import type { EntradaPlanejada, SistemaTerminacao } from '../types';
import * as servico from '../services/planoTaticoService';
import type { DadosEntrada, DadosSistema } from '../services/planoTaticoService';

function ordenarSistemas(linhas: SistemaTerminacao[]): SistemaTerminacao[] {
  return [...linhas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true, sensitivity: 'base' }));
}

function ordenarEntradas(linhas: EntradaPlanejada[]): EntradaPlanejada[] {
  return [...linhas].sort(
    (a, b) => a.data_entrada.localeCompare(b.data_entrada) || (a.created_at ?? '').localeCompare(b.created_at ?? ''),
  );
}

export function usePlanoTatico(profile: Profile | null) {
  const farmId = profile?.farm_id ?? '';
  const usuarioId = profile?.id ?? '';
  const escopo = useEscopo(profile);
  const sufixo = `${farmId}_${usuarioId}`;

  const sistemasQ = useOfflineData<SistemaTerminacao>({
    key: `plano_tatico_sistemas_${sufixo}`,
    tableName: 'sistemas_terminacao',
    filter: (q) => q.eq('farm_id', farmId).order('nome'),
    dependencies: [farmId, escopo],
    enabled: !!farmId,
    local: {
      escopo,
      ler: async (e) =>
        ordenarSistemas(
          (await lerTabela('sistemas_terminacao', e))
            .filter((r) => r.farm_id === farmId)
            .map((r) => semEscopo(r) as SistemaTerminacao),
        ),
    },
  });

  const entradasQ = useOfflineData<EntradaPlanejada>({
    key: `plano_tatico_entradas_${sufixo}`,
    tableName: 'entradas_planejadas',
    filter: (q) => q.eq('farm_id', farmId).order('data_entrada'),
    dependencies: [farmId, escopo],
    enabled: !!farmId,
    local: {
      escopo,
      ler: async (e) =>
        ordenarEntradas(
          (await lerTabela('entradas_planejadas', e))
            .filter((r) => r.farm_id === farmId)
            .map((r) => semEscopo(r) as EntradaPlanejada),
        ),
    },
  });

  const retirosQ = useOfflineData<Retiro>({
    key: `plano_tatico_retiros_${sufixo}`,
    tableName: 'retiros',
    select: 'id, farm_id, name',
    filter: (q) => q.eq('farm_id', farmId).order('name'),
    dependencies: [farmId, escopo],
    enabled: !!farmId,
    local: {
      escopo,
      ler: async (e) =>
        ordenarPorNome(
          (await lerTabela('retiros', e)).filter((r) => r.farm_id === farmId).map((r) => semEscopo(r) as Retiro),
        ),
    },
  });

  const sistemas = useMemo(() => ordenarSistemas(sistemasQ.data), [sistemasQ.data]);
  const entradas = useMemo(() => ordenarEntradas(entradasQ.data), [entradasQ.data]);
  const retiros = retirosQ.data;

  const { refresh: recarregarSistemas } = sistemasQ;
  const { refresh: recarregarEntradas } = entradasQ;
  const recarregar = useCallback(async () => {
    await Promise.all([recarregarSistemas(), recarregarEntradas()]);
  }, [recarregarSistemas, recarregarEntradas]);

  /** Grava e recarrega. O erro (já traduzido) sobe para a tela mostrar. */
  const gravar = useCallback(
    async (acao: () => Promise<void>) => {
      await acao();
      // A gravação vai direto ao servidor: baixa o pacote de novo para o aparelho
      // mostrar o plano atual se o sinal cair. Em segundo plano e sem erro na tela
      // (`atualizarPacoteDeCampo` devolve o resultado, não rejeita).
      if (farmId && usuarioId) void atualizarPacoteDeCampo({ farmId, userId: usuarioId }, { forcar: true });
      await recarregar();
    },
    [farmId, usuarioId, recarregar],
  );

  const actions = useMemo(
    () => ({
      recarregar,
      criarEntrada: (dados: DadosEntrada, id: string) => gravar(() => servico.criarEntrada(farmId, dados, id)),
      atualizarEntrada: (id: string, dados: DadosEntrada) => gravar(() => servico.atualizarEntrada(id, dados)),
      marcarRealizada: (id: string, dataReal: string, cabecasReais: number) =>
        gravar(() => servico.marcarRealizada(id, dataReal, cabecasReais)),
      cancelarEntrada: (id: string) => gravar(() => servico.cancelarEntrada(id)),
      voltarParaPlanejada: (id: string) => gravar(() => servico.voltarParaPlanejada(id)),
      apagarEntrada: (id: string) => gravar(() => servico.apagarEntrada(id)),
      criarSistema: (dados: DadosSistema, id: string) => gravar(() => servico.criarSistema(farmId, dados, id)),
      atualizarSistema: (id: string, dados: DadosSistema) => gravar(() => servico.atualizarSistema(id, dados)),
      definirSistemaAtivo: (id: string, ativo: boolean) => gravar(() => servico.definirSistemaAtivo(id, ativo)),
      apagarSistema: (id: string) => gravar(() => servico.apagarSistema(id)),
    }),
    [farmId, gravar, recarregar],
  );

  const isOffline = sistemasQ.isOffline || entradasQ.isOffline;
  const podeEditar = podeEditarPlanoTatico(profile?.role);

  return {
    state: {
      sistemas,
      entradas,
      retiros,
      loading: sistemasQ.loading || entradasQ.loading,
      /** Erro só quando não há nada para mostrar (nem do aparelho). */
      error: sistemasQ.error ?? entradasQ.error,
      isOffline,
      /** Lido do banco do aparelho (servidor fora do ar ou offline). */
      dadosDoAparelho: sistemasQ.origem === 'local' || entradasQ.origem === 'local',
      escopo,
    },
    permissoes: {
      /** O papel pode editar (admin/controller). */
      podeEditar,
      /** Pode editar AGORA: papel certo e com internet. */
      escritaLiberada: podeEditar && !isOffline,
    },
    actions,
  };
}

export type PlanoTatico = ReturnType<typeof usePlanoTatico>;
