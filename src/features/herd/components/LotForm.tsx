import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Combobox } from '@/components/ui/combobox';
import { Package, Activity, MapPin, Droplet, Check, AlertTriangle } from 'lucide-react';
import { herdService, LoteRecusadoError } from '../services/herdService';
import {
  formularioVazio,
  montarInsertDeLote,
  montarUpdateDeLote,
  quantidadeFoiAlterada,
  type FormularioLote,
} from '../utils/formularioLote';
import {
  CATEGORIAS_ANIMAIS,
  SEXOS_ANIMAIS,
  OPCAO_NENHUM,
  lerPeso,
  loteAtivoComMesmoNome,
  validarNovoLote,
} from '@/entities/lots/campos';
import { mapaLoteAtivoPorPasto, mensagemErroLote, MENSAGEM_PASTO_OCUPADO } from '@/entities/lots/loteDoPasto';
import type { Lot, Pasture, Supplement, Breed } from '@/types';

interface LotFormProps {
  isOpen: boolean;
  onClose: () => void;
  editingLot: Partial<Lot> | null;
  pastures: Pasture[];
  supplements: Supplement[];
  breeds: Breed[];
  /** Lotes ativos da fazenda (para nome repetido e pasto ocupado) */
  lots?: Lot[];
  farmId: string;
  onSave: () => Promise<void>;
}

function formularioDoLote(lote: Partial<Lot>): FormularioLote {
  return {
    name: lote.name || '',
    animalCount: lote.animal_count || 0,
    pastureId: lote.pasture_id || '',
    supplementId: lote.supplement_id || '',
    animalCategory: lote.animal_category || '',
    animalSex: lote.animal_sex || '',
    averageWeight: lote.average_weight_kg != null ? String(lote.average_weight_kg).replace('.', ',') : '',
    breedIds: lote.breed_ids || [],
  };
}

const SEM_LOTES: Lot[] = [];

export const LotForm: React.FC<LotFormProps> = ({
  isOpen,
  onClose,
  editingLot,
  pastures,
  supplements,
  breeds,
  lots = SEM_LOTES,
  farmId,
  onSave,
}) => {
  const [form, setForm] = useState<FormularioLote>(formularioVazio);
  const [motivoAjuste, setMotivoAjuste] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const editandoId = editingLot?.id ?? null;
  const quantidadeOriginal = editingLot?.animal_count ?? 0;

  // Sempre recomeça ao abrir: "Novo lote" não herda o último lote editado
  useEffect(() => {
    if (!isOpen) return;
    setForm(editingLot?.id ? formularioDoLote(editingLot) : formularioVazio());
    setMotivoAjuste('');
  }, [editingLot, isOpen]);

  const atualizar = <K extends keyof FormularioLote>(campo: K, valor: FormularioLote[K]) =>
    setForm((prev) => ({ ...prev, [campo]: valor }));

  const lotePorPasto = useMemo(() => mapaLoteAtivoPorPasto(lots), [lots]);

  const pastureOptions = useMemo(
    () =>
      pastures.map((p) => {
        const ocupante = lotePorPasto.get(p.id);
        const ocupado = !!ocupante && ocupante.id !== editandoId;
        return { value: p.id, label: ocupado ? `${p.name} — ocupado (${ocupante.name})` : p.name };
      }),
    [pastures, lotePorPasto, editandoId],
  );

  const ocupanteDoPasto = form.pastureId ? lotePorPasto.get(form.pastureId) : undefined;
  const pastoOcupado = !!ocupanteDoPasto && ocupanteDoPasto.id !== editandoId;
  const nomeRepetido = loteAtivoComMesmoNome(lots, form.name, editandoId);
  const ajustandoQuantidade = !!editandoId && quantidadeFoiAlterada(form, quantidadeOriginal);

  const toggleBreed = (breedId: string) => {
    atualizar(
      'breedIds',
      form.breedIds.includes(breedId) ? form.breedIds.filter((id) => id !== breedId) : [...form.breedIds, breedId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmId) return;

    const peso = lerPeso(form.averageWeight);
    if (form.averageWeight.trim() && peso == null) {
      toast.error('Peso médio inválido. Use apenas números (ex.: 320,5).');
      return;
    }

    if (!editandoId) {
      const erro = validarNovoLote({
        name: form.name,
        pasture_id: form.pastureId,
        animal_category: form.animalCategory,
        animal_sex: form.animalSex,
        average_weight_kg: peso,
      });
      if (erro) {
        toast.error(erro);
        return;
      }
    } else {
      if (!form.name.trim()) {
        toast.error('Informe o nome do lote.');
        return;
      }
      if (!form.pastureId) {
        toast.error('Escolha o pasto do lote.');
        return;
      }
      if (ajustandoQuantidade && !motivoAjuste.trim()) {
        toast.error('Informe o motivo do ajuste da quantidade.');
        return;
      }
    }

    if (pastoOcupado) {
      toast.error(MENSAGEM_PASTO_OCUPADO);
      return;
    }

    setIsSubmitting(true);
    try {
      if (editandoId) {
        // Dois itens na outbox (issue #44): a edição dos campos (sem animal_count)
        // e, se a quantidade mudou, o ajuste pela RPC (novo saldo absoluto) como
        // item próprio que depende da edição. Cada um tem estado em Pendências.
        const result = await herdService.update(farmId, editandoId, montarUpdateDeLote(form), {
          nome: editingLot?.name,
          ajuste: ajustandoQuantidade
            ? {
                nova_quantidade: Math.trunc(form.animalCount),
                motivo: motivoAjuste,
                quantidade_base: quantidadeOriginal,
                // Lançamentos pendentes já somados na contagem que a tela mostrou (borda do #34)
                itens_na_base: (editingLot as { _pendentes?: string[] } | null)?._pendentes ?? [],
              }
            : undefined,
        });
        toast.success(result.offline
          ? 'Lote salvo no aparelho. Será sincronizado quando houver conexão.'
          : ajustandoQuantidade
            ? 'Lote salvo. A alteração e o ajuste da quantidade estão sendo enviados.'
            : 'Lote atualizado.');
      } else {
        const result = await herdService.create(farmId, montarInsertDeLote(form));
        toast.success(result.offline
          ? 'Lote salvo no aparelho. Será sincronizado quando houver conexão.'
          : 'Lote criado com sucesso!');
      }
      await onSave();
      onClose();
    } catch (error: unknown) {
      if (error instanceof LoteRecusadoError && error.code === 'AJUSTE_NAO_SALVO') {
        // A edição dos campos JÁ está na outbox; só o ajuste não entrou. Manter o
        // modal aberto faria um novo "Salvar" enfileirar a edição de novo (duplicada).
        toast.error('Alteração salva, mas a quantidade não', { description: error.message });
        await onSave();
        onClose();
        return;
      }
      toast.error('Erro ao salvar lote', { description: mensagemErroLote(error) });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-background border-border text-foreground sm:max-w-lg rounded-none max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground text-xl font-extrabold tracking-tight">
            {editingLot?.id ? 'AJUSTAR LOTE' : 'NOVO LOTE'}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            {editingLot?.id
              ? 'Atualize as métricas do rebanho'
              : 'Cadastre um novo agrupamento de animais'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 mt-4">
          {/* Nome do Lote */}
          <div className="space-y-2">
            <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em] flex items-center gap-2">
              <Package size={14} className="text-signal" />
              IDENTIFICAÇÃO DO LOTE
            </Label>
            <Input
              type="text"
              value={form.name}
              onChange={(e) => atualizar('name', e.target.value)}
              placeholder="Ex: Lote 01 - Novilhas"
              required
              className="bg-transparent border-input text-foreground rounded-none h-10 text-sm focus-visible:border-ring focus-visible:ring-0 placeholder:text-muted-foreground"
            />
            {nomeRepetido && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <AlertTriangle size={12} className="text-accent shrink-0" />
                Já existe um lote ativo chamado “{nomeRepetido.name}”. Você pode salvar mesmo assim.
              </p>
            )}
          </div>

          {/* Quantidade + Pasto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em] flex items-center gap-2">
                <Activity size={14} className="text-signal" />
                QUANTIDADE
              </Label>
              <Input
                type="number"
                value={form.animalCount || ''}
                onChange={(e) => atualizar('animalCount', parseInt(e.target.value, 10) || 0)}
                min={0}
                step={1}
                className="bg-transparent border-input text-foreground rounded-none h-10 text-sm focus-visible:border-ring focus-visible:ring-0"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em] flex items-center gap-2">
                <MapPin size={14} className="text-signal" />
                LOCALIZAÇÃO
              </Label>
              <Combobox
                options={pastureOptions}
                value={form.pastureId}
                onChange={(v) => atualizar('pastureId', v)}
                placeholder="Selecionar Pasto..."
                searchPlaceholder="Buscar pasto..."
                emptyText="Nenhum pasto encontrado."
              />
              {pastoOcupado && (
                <p className="text-xs text-destructive">{MENSAGEM_PASTO_OCUPADO}</p>
              )}
            </div>
          </div>

          {/* Ajuste manual da quantidade (só na edição): pede motivo e usa a RPC */}
          {ajustandoQuantidade && (
            <div className="space-y-2 border border-border bg-secondary p-3">
              <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em]">
                MOTIVO DO AJUSTE ({quantidadeOriginal} → {Math.trunc(form.animalCount || 0)} cabeças)
              </Label>
              <Input
                type="text"
                value={motivoAjuste}
                onChange={(e) => setMotivoAjuste(e.target.value)}
                placeholder="Ex: contagem no curral"
                maxLength={200}
                aria-label="Motivo do ajuste"
                className="bg-transparent border-input text-foreground rounded-none h-10 text-sm focus-visible:border-ring focus-visible:ring-0 placeholder:text-muted-foreground"
              />
              <p className="text-xs text-muted-foreground">
                Mortes, nascimentos e transferências já atualizam a quantidade sozinhos. Use o ajuste só para corrigir a contagem. Exige conexão.
              </p>
            </div>
          )}

          {/* Animal Category, Sex, Weight */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[0.65rem] font-semibold uppercase tracking-wide">Categoria{editandoId ? '' : ' *'}</Label>
              <select value={form.animalCategory} onChange={(e) => atualizar('animalCategory', e.target.value)}
                aria-label="Categoria"
                className="w-full h-10 bg-transparent border border-border px-2.5 text-sm text-foreground focus:border-ring outline-none">
                <option value="">—</option>
                {CATEGORIAS_ANIMAIS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[0.65rem] font-semibold uppercase tracking-wide">Sexo{editandoId ? '' : ' *'}</Label>
              <select value={form.animalSex} onChange={(e) => atualizar('animalSex', e.target.value)}
                aria-label="Sexo"
                className="w-full h-10 bg-transparent border border-border px-2.5 text-sm text-foreground focus:border-ring outline-none">
                <option value="">—</option>
                {SEXOS_ANIMAIS.map((sx) => (
                  <option key={sx.value} value={sx.value}>{sx.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[0.65rem] font-semibold uppercase tracking-wide">Peso Méd. (kg){editandoId ? '' : ' *'}</Label>
              <Input type="text" inputMode="decimal" aria-label="Peso médio (kg)" value={form.averageWeight}
                onChange={(e) => atualizar('averageWeight', e.target.value)} placeholder="Ex: 320,5" className="h-10 text-sm" />
            </div>
          </div>

          {/* Suplemento */}
          <div className="space-y-2">
            <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em] flex items-center gap-2">
              <Droplet size={14} className="text-signal" />
              SUPLEMENTO / NUTRIÇÃO
            </Label>
            <Select value={form.supplementId || OPCAO_NENHUM} onValueChange={(v) => atualizar('supplementId', v)}>
              <SelectTrigger className="bg-transparent border-border text-foreground rounded-none h-10 text-sm">
                <SelectValue placeholder="Selecione o Suplemento..." />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border">
                <SelectItem value={OPCAO_NENHUM} className="text-popover-foreground focus:bg-accent focus:text-accent-foreground">
                  Nenhum suplemento
                </SelectItem>
                {supplements.map((s) => (
                  <SelectItem key={s.id} value={s.id} className="text-popover-foreground focus:bg-accent focus:text-accent-foreground">
                    {s.name} ({s.consumption_g_day}g/dia)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

          {/* Raças */}
          <div className="space-y-2">
            <Label className="text-[0.7rem] font-semibold text-card-foreground uppercase tracking-[0.06em] flex items-center gap-2">
              <Activity size={14} className="text-signal" />
              RAÇAS
            </Label>
            <div className="flex flex-wrap gap-2">
              {breeds.map((breed) => (
                <button
                  key={breed.id}
                  type="button"
                  onClick={() => toggleBreed(breed.id)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-[3px] border transition-colors ${
                    form.breedIds.includes(breed.id)
                      ? 'bg-signal text-primary-foreground border-signal'
                      : 'bg-transparent text-foreground border-border hover:bg-secondary'
                  }`}
                >
                  {breed.name}
                </button>
              ))}
              {breeds.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhuma raça cadastrada.</p>
              )}
            </div>
          </div>
          </div>

          {/* Submit */}
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-primary text-primary-foreground hover:bg-primary/90 rounded-none h-12 text-[0.875rem] font-medium tracking-tight"
          >
            <Check size={20} className="mr-2" />
            {editingLot?.id ? 'ATUALIZAR DADOS' : 'CONFIRMAR E CRIAR LOTE'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
