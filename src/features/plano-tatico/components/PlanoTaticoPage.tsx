import { useState } from 'react';
import { Loader2, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AvisoDadosLocais } from '@/components/AvisoDadosLocais';
import type { Profile } from '@/types';
import { usePlanoTatico } from '../hooks/usePlanoTatico';
import { CronogramaDeAbates } from './CronogramaDeAbates';
import { ListaDeEntradas } from './ListaDeEntradas';
import { ListaDeSistemas } from './ListaDeSistemas';
import { MOTIVO_SEM_INTERNET } from './avisar';

interface PlanoTaticoPageProps {
  profile: Profile | null;
}

type Aba = 'cronograma' | 'entradas' | 'sistemas';

const CLASSE_ABA =
  'rounded-none border-0 px-4 py-2 font-body text-sm font-medium data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none';

/**
 * Plano tático (issue #135): cronograma de abates, entradas planejadas e
 * sistemas de terminação. Admin e controller editam (só online); o capataz
 * consulta, inclusive sem internet (banco do aparelho).
 */
export function PlanoTaticoPage({ profile }: PlanoTaticoPageProps) {
  const [aba, setAba] = useState<Aba>('cronograma');
  const { state, permissoes, actions } = usePlanoTatico(profile);
  const { sistemas, entradas, retiros, loading, error, isOffline, dadosDoAparelho, escopo } = state;
  const semNada = sistemas.length === 0 && entradas.length === 0;

  return (
    <div className="reveal space-y-6 pb-8">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold leading-tight text-foreground">Plano tático</h1>
        <p className="font-body text-base text-muted-foreground">
          Quantas cabeças fecham em cada sistema de terminação e quando saem para o abate.
        </p>
      </header>

      <AvisoDadosLocais
        escopo={escopo}
        visivel={dadosDoAparelho}
        mensagem={isOffline ? undefined : 'Não foi possível buscar no servidor. Mostrando os dados salvos no aparelho.'}
      />
      {dadosDoAparelho && !isOffline && (
        <Button variant="outline" size="sm" className="rounded-none" onClick={() => void actions.recarregar()}>
          Tentar de novo
        </Button>
      )}

      {permissoes.podeEditar && isOffline && (
        <p role="status" className="flex items-center gap-2 border border-border bg-secondary px-3 py-2 font-body text-sm text-muted-foreground">
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          {MOTIVO_SEM_INTERNET}. Você pode consultar o plano; para lançar ou alterar, conecte-se.
        </p>
      )}

      {loading && semNada ? (
        <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-label="Carregando o plano tático">
          <Loader2 className="size-8 animate-spin text-signal" aria-hidden="true" />
        </div>
      ) : error && semNada ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span>Não foi possível carregar o plano tático. {error.message}</span>
          <Button variant="outline" size="sm" className="rounded-none" onClick={() => void actions.recarregar()}>
            Tentar de novo
          </Button>
        </div>
      ) : (
        <Tabs value={aba} onValueChange={(v) => setAba(v as Aba)} className="gap-6">
          <TabsList variant="line" className="h-auto w-full justify-start gap-2 overflow-x-auto border-b border-border p-0">
            <TabsTrigger value="cronograma" className={CLASSE_ABA}>
              Cronograma de abates
            </TabsTrigger>
            <TabsTrigger value="entradas" className={CLASSE_ABA}>
              Entradas
            </TabsTrigger>
            <TabsTrigger value="sistemas" className={CLASSE_ABA}>
              Sistemas
            </TabsTrigger>
          </TabsList>
          <TabsContent value="cronograma">
            <CronogramaDeAbates entradas={entradas} sistemas={sistemas} />
          </TabsContent>
          <TabsContent value="entradas">
            <ListaDeEntradas
              entradas={entradas}
              sistemas={sistemas}
              retiros={retiros}
              podeEditar={permissoes.podeEditar}
              escritaLiberada={permissoes.escritaLiberada}
              actions={actions}
            />
          </TabsContent>
          <TabsContent value="sistemas">
            <ListaDeSistemas
              sistemas={sistemas}
              entradas={entradas}
              podeEditar={permissoes.podeEditar}
              escritaLiberada={permissoes.escritaLiberada}
              actions={actions}
            />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

export default PlanoTaticoPage;
