import React, { useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { CowIcon } from '@/components/icons/CowIcon';
import { Activity, Package, Users, Weight } from 'lucide-react';
import { calcularComposicaoDoLote } from '../utils/composicaoDoLote';
import { DIAS_JANELA_PACOTE } from '@/lib/gestaoLocal';
import { useLotBirthBreakdown } from '../hooks/useLotBirthBreakdown';
import type { Escopo } from '@/lib/bancoLocal';
import type { DeathRecord } from '@/types';

const CATEGORY_LABELS: Record<string, string> = {
  vaca: 'Vaca',
  novilha: 'Novilha',
  garrote: 'Garrote',
  touro: 'Touro',
  bezerro: 'Bezerro(a)',
  boi_magro: 'Boi Magro',
  boi: 'Boi',
};

const SEX_LABELS: Record<string, string> = {
  macho: 'Macho',
  femea: 'Fêmea',
};

export interface LotDetails {
  id: string;
  name: string;
  animal_count?: number;
  pasture_id?: string | null;
  animal_category?: string;
  animal_sex?: string;
  average_weight_kg?: number;
  pastures?: { name?: string; retiro_id?: string } | null;
  supplements?: { name?: string; consumption_g_day?: number } | null;
}

interface LotDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lot: LotDetails | null;
  deaths?: DeathRecord[];
  /** Escopo do banco local (fazenda:usuário) de onde vêm os nascimentos do lote. */
  escopo?: Escopo | null;
}

const InfoCard: React.FC<{
  label: string;
  value: string;
  icon: React.ReactNode;
}> = ({ label, value, icon }) => (
  <div className="p-3 bg-muted/50 rounded-none">
    <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.1em] text-muted-foreground flex items-center gap-1.5">
      {icon} {label}
    </p>
    <p className="text-sm font-bold text-foreground mt-1">{value}</p>
  </div>
);

export const LotDetailsModal: React.FC<LotDetailsModalProps> = ({
  isOpen,
  onClose,
  lot,
  deaths = [],
  escopo = null,
}) => {
  const { breakdown, primeiroNascimento, primeiroNascimentoPorGrupo, loading } = useLotBirthBreakdown(escopo, lot?.id ?? null);

  const composicao = useMemo(
    () =>
      calcularComposicaoDoLote({
        breakdown,
        mortes: deaths,
        loteId: lot?.id,
        animalCount: lot?.animal_count ?? 0,
        primeiroNascimento,
        primeiroNascimentoPorGrupo,
      }),
    [breakdown, deaths, lot?.id, lot?.animal_count, primeiroNascimento, primeiroNascimentoPorGrupo],
  );
  const totalHead = composicao.totalEstimado;

  const categoryLabel = lot?.animal_category
    ? CATEGORY_LABELS[lot.animal_category] || lot.animal_category
    : '—';
  const sexLabel = lot?.animal_sex ? SEX_LABELS[lot.animal_sex] || lot.animal_sex : '—';
  const weightLabel = lot?.average_weight_kg ? `${lot.average_weight_kg} kg` : '—';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md border-border bg-card">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-none bg-signal/10 flex items-center justify-center">
              <CowIcon size={20} className="text-signal" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">{lot?.name}</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {lot?.pastures?.name || 'Pasto não informado'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Info atual do lote */}
        <div className="grid grid-cols-2 gap-3 mt-2">
          <InfoCard label="Categoria" value={categoryLabel} icon={<Package size={12} className="text-signal" />} />
          <InfoCard label="Sexo" value={sexLabel} icon={<Users size={12} className="text-signal" />} />
          <InfoCard label="Peso médio" value={weightLabel} icon={<Weight size={12} className="text-signal" />} />
          <InfoCard label="Cabeças" value={String(lot?.animal_count ?? 0)} icon={<Activity size={12} className="text-signal" />} />
        </div>

        {/* Composição por raça + sexo (estimativa: nascimentos - mortes) */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-extrabold uppercase tracking-[1.5px] text-card-foreground">
              Composição por Raça e Sexo
            </h4>
            {composicao.totalNascimentos > 0 && (
              <Badge variant="secondary" className="font-bold rounded-[3px]">
                {totalHead} {totalHead === 1 ? 'cabeça' : 'cabeças'}
              </Badge>
            )}
          </div>

          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-9 w-full rounded-none" />
              <Skeleton className="h-9 w-full rounded-none" />
            </div>
          ) : composicao.linhas.length === 0 && composicao.totalNascimentos === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Nenhum nascimento registrado neste lote.
            </p>
          ) : (
            <div className="divide-y divide-border border border-border">
              {composicao.linhas
                .filter((item) => item.quantity > 0)
                .map((item) => (
                  <div
                    key={`${item.breed_id}-${item.sex}`}
                    className="flex items-center justify-between px-3 py-2"
                  >
                    <span className="text-sm text-foreground">
                      <span className="font-semibold">{item.breed_name}</span>
                      <span className="text-muted-foreground"> · {SEX_LABELS[item.sex] || item.sex}</span>
                    </span>
                    <Badge variant="secondary" className="font-bold rounded-[3px]">{item.quantity}</Badge>
                  </div>
                ))}
              {composicao.mortesForaDaJanela > 0 && (
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-sm text-muted-foreground">
                    Mortes de animais que não constam nos nascimentos (nasceram antes do primeiro registro do lote ou do grupo)
                  </span>
                  <Badge variant="secondary" className="font-bold rounded-[3px]">
                    −{composicao.mortesForaDaJanela}
                  </Badge>
                </div>
              )}
              {composicao.mortesSemClassificacao > 0 && (
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-sm text-muted-foreground">
                    Mortes sem raça/sexo informado (não abatidas de nenhum grupo)
                  </span>
                  <Badge variant="secondary" className="font-bold rounded-[3px]">
                    −{composicao.mortesSemClassificacao}
                  </Badge>
                </div>
              )}
            </div>
          )}

          {!loading && (
            <div className="mt-2 space-y-1 text-xs text-muted-foreground" aria-live="polite">
              <p>
                Estimativa a partir dos nascimentos dos últimos {DIAS_JANELA_PACOTE.nascimentos} dias
                {composicao.totalNascimentos > 0 ? `: ${composicao.totalEstimado} ${composicao.totalEstimado === 1 ? 'cabeça' : 'cabeças'}` : ''}
                . Cabeças do lote: {lot?.animal_count ?? 0}.
              </p>
              {composicao.naoClassificadas > 0 && (
                <p className="text-foreground font-semibold">
                  {composicao.naoClassificadas} {composicao.naoClassificadas === 1 ? 'cabeça não classificada' : 'cabeças não classificadas'} —
                  vieram de transferência/entrada manual.
                </p>
              )}
              {composicao.excedente > 0 && (
                <p className="text-destructive font-semibold">
                  A estimativa tem {composicao.excedente} {composicao.excedente === 1 ? 'cabeça' : 'cabeças'} a mais que o lote —
                  verifique saídas, vendas ou mortes não lançadas.
                </p>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
