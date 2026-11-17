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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, Trash2, Check } from 'lucide-react';
import { herdService } from '../services/herdService';
import {
  CATEGORIAS_ANIMAIS,
  SEXOS_ANIMAIS,
  OPCAO_NENHUM,
  idOuNulo,
  lerPeso,
  loteAtivoComMesmoNome,
  normalizarNomeLote,
} from '@/entities/lots/campos';
import { linhaEmMassaVazia, linhaVazia, validarLinhasEmMassa, type BulkLotRow } from '../utils/linhasEmMassa';
import { mapaLoteAtivoPorPasto, mensagemErroLote } from '@/entities/lots/loteDoPasto';
import type { Lot, Pasture, Supplement } from '@/types';

interface BulkLotFormProps {
  isOpen: boolean;
  onClose: () => void;
  pastures: Pasture[];
  supplements: Supplement[];
  /** Lotes ativos da fazenda (para nome repetido e pasto ocupado) */
  lots?: Lot[];
  farmId: string;
  onSave: () => Promise<void>;
}

const emptyRow = linhaEmMassaVazia;

const SEM_LOTES: Lot[] = [];

export const BulkLotForm: React.FC<BulkLotFormProps> = ({
  isOpen,
  onClose,
  pastures,
  supplements,
  lots = SEM_LOTES,
  farmId,
  onSave,
}) => {
  const [rows, setRows] = useState<BulkLotRow[]>([emptyRow()]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRows([emptyRow()]);
    }
  }, [isOpen]);

  const updateRow = (index: number, field: keyof BulkLotRow, value: string | number) => {
    setRows((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const removeRow = (index: number) => {
    if (rows.length === 1) return;
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const addRow = () => {
    setRows((prev) => [...prev, emptyRow()]);
  };

  const lotePorPasto = useMemo(() => mapaLoteAtivoPorPasto(lots), [lots]);

  // Nome repetido: com um lote ativo da fazenda ou com outra linha (só aviso)
  const nomesRepetidos = useMemo(() => {
    const contagem = new Map<string, number>();
    rows.forEach((r) => {
      const n = normalizarNomeLote(r.name);
      if (n) contagem.set(n, (contagem.get(n) ?? 0) + 1);
    });
    return rows.map((r) => {
      const n = normalizarNomeLote(r.name);
      if (!n) return false;
      return (contagem.get(n) ?? 0) > 1 || !!loteAtivoComMesmoNome(lots, r.name);
    });
  }, [rows, lots]);

  const filledRows = rows.filter((r) => !linhaVazia(r));

  const handleSubmit = async () => {
    if (filledRows.length === 0) {
      toast.info('Preencha pelo menos um lote: nome, quantidade, pasto, categoria, sexo e peso médio.');
      return;
    }

    const erro = validarLinhasEmMassa(rows, lotePorPasto);
    if (erro) {
      toast.error(erro);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await herdService.createBulk(
        farmId,
        filledRows.map((r) => ({
          name: r.name.trim(),
          animal_count: r.animal_count,
          pasture_id: idOuNulo(r.pasture_id),
          supplement_id: idOuNulo(r.supplement_id),
          animal_category: r.animal_category,
          animal_sex: r.animal_sex,
          average_weight_kg: lerPeso(r.average_weight),
        })),
      );
      toast.success(result.offline
        ? 'Lotes salvos no aparelho. Serão sincronizados quando houver conexão.'
        : 'Lotes criados em massa!');
      await onSave();
      onClose();
    } catch (error: unknown) {
      toast.error('Erro ao salvar lotes', { description: mensagemErroLote(error, 'Não foi possível salvar os lotes.') });
    } finally {
      setIsSubmitting(false);
    }
  };

  const validCount = filledRows.length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-background border-border text-foreground sm:max-w-6xl rounded-none max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground text-xl font-extrabold tracking-tight">
            REGISTRO EM MASSA
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            Cadastre múltiplos lotes simultaneamente
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-x-auto rounded-none border border-border my-6">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary border-border hover:bg-secondary">
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em]">
                  Nome do Lote
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em] w-[120px]">
                  Qtd Animais
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em] min-w-[200px]">
                  Pasto
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em] min-w-[140px]">
                  Categoria
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em] min-w-[110px]">
                  Sexo
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em] w-[110px]">
                  Peso (kg)
                </TableHead>
                <TableHead className="text-[0.7rem] font-semibold text-muted-foreground uppercase tracking-[0.06em] min-w-[200px]">
                  Suplemento
                </TableHead>
                <TableHead className="w-[50px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={index} className="border-border hover:bg-accent/50">
                  <TableCell className="p-3">
                    <Input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateRow(index, 'name', e.target.value)}
                      placeholder="Ex: Lote A"
                      className="bg-transparent border-input text-foreground rounded-none h-9 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-0"
                    />
                    {nomesRepetidos[index] && (
                      <p className="text-[0.7rem] text-muted-foreground mt-1">Nome já usado em outro lote ativo.</p>
                    )}
                  </TableCell>
                  <TableCell className="p-3">
                    <Input
                      type="number"
                      value={row.animal_count || ''}
                      onChange={(e) => updateRow(index, 'animal_count', parseInt(e.target.value, 10) || 0)}
                      min={0}
                      className="bg-transparent border-input text-foreground rounded-none h-9 text-sm focus-visible:border-ring focus-visible:ring-0"
                    />
                  </TableCell>
                  <TableCell className="p-3">
                    <Select
                      value={row.pasture_id}
                      onValueChange={(val) => updateRow(index, 'pasture_id', val)}
                    >
                      <SelectTrigger className="bg-transparent border-input text-foreground rounded-none h-9 text-sm">
                        <SelectValue placeholder="Pasto..." />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border">
                        {pastures.map((p) => {
                          const ocupante = lotePorPasto.get(p.id);
                          return (
                            <SelectItem key={p.id} value={p.id} disabled={!!ocupante} className="text-popover-foreground focus:bg-accent focus:text-accent-foreground">
                              {ocupante ? `${p.name} — ocupado (${ocupante.name})` : p.name}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="p-3">
                    <select
                      value={row.animal_category}
                      onChange={(e) => updateRow(index, 'animal_category', e.target.value)}
                      aria-label="Categoria"
                      className="w-full h-9 bg-transparent border border-input px-2 text-sm text-foreground focus:border-ring outline-none"
                    >
                      <option value="">—</option>
                      {CATEGORIAS_ANIMAIS.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  </TableCell>
                  <TableCell className="p-3">
                    <select
                      value={row.animal_sex}
                      onChange={(e) => updateRow(index, 'animal_sex', e.target.value)}
                      aria-label="Sexo"
                      className="w-full h-9 bg-transparent border border-input px-2 text-sm text-foreground focus:border-ring outline-none"
                    >
                      <option value="">—</option>
                      {SEXOS_ANIMAIS.map((sx) => (
                        <option key={sx.value} value={sx.value}>{sx.label}</option>
                      ))}
                    </select>
                  </TableCell>
                  <TableCell className="p-3">
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={row.average_weight}
                      onChange={(e) => updateRow(index, 'average_weight', e.target.value)}
                      placeholder="Ex: 320,5"
                      aria-label="Peso médio (kg)"
                      className="bg-transparent border-input text-foreground rounded-none h-9 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-0"
                    />
                  </TableCell>
                  <TableCell className="p-3">
                    <Select
                      value={row.supplement_id || OPCAO_NENHUM}
                      onValueChange={(val) => updateRow(index, 'supplement_id', val)}
                    >
                      <SelectTrigger className="bg-transparent border-input text-foreground rounded-none h-9 text-sm">
                        <SelectValue placeholder="Suplemento..." />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border">
                        <SelectItem value={OPCAO_NENHUM} className="text-popover-foreground focus:bg-accent focus:text-accent-foreground">
                          Nenhum
                        </SelectItem>
                        {supplements.map((s) => (
                          <SelectItem key={s.id} value={s.id} className="text-popover-foreground focus:bg-accent focus:text-accent-foreground">
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="p-3 text-center">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeRow(index)}
                      disabled={rows.length === 1}
                      className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="p-4 bg-secondary flex justify-center border-t border-border">
            <Button
              variant="outline"
              onClick={addRow}
              className="w-full border-dashed border-border text-foreground bg-transparent hover:bg-accent hover:text-accent-foreground rounded-none"
            >
              <Plus size={16} className="mr-2" />
              ADICIONAR MAIS UMA LINHA
            </Button>
          </div>
        </div>

        <div className="flex gap-4">
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1 border-border text-foreground bg-transparent hover:bg-accent hover:text-accent-foreground rounded-none"
          >
            CANCELAR
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex-[2] bg-primary text-primary-foreground hover:bg-primary/90 rounded-none"
          >
            <Check size={20} className="mr-2" />
            SALVAR TODOS OS LOTES ({validCount})
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
