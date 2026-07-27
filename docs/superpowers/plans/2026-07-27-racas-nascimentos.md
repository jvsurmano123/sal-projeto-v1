# Raças e Detalhamento de Nascimentos — Plano de Implementação

> **Para agentes:** Use superpowers:subagent-driven-development ou superpowers:executing-plans. Steps usam checkbox (`- [ ]`).

**Goal:** Adicionar suporte a raças por fazenda, detalhamento de raça+sexo nos registros de nascimento, e raças nos lotes.

**Architecture:** Duas tabelas novas (`breeds`, `birth_details`), uma alteração em `lots` (`breed_ids UUID[]`), nova seção de raças no SettingsPage, BirthFormModal reformulado com tabela de linhas raça+sexo+quantidade, LotForm com multi-select de raças.

**Tech Stack:** React 19, TypeScript, Supabase, shadcn/ui, Tailwind CSS, react-hook-form + zod

**Spec:** `docs/superpowers/specs/2026-07-27-racas-nascimentos-design.md`

## Global Constraints

- Todas as cores via tokens semânticos Tailwind — NUNCA `bg-[#xxx]`, `text-[#xxx]`, `border-[#xxx]`
- `rounded-none` para botões/cards/inputs (padrão Máxima = 0px), `rounded-[3px]` para badges, `rounded-full` apenas circular
- `font-display` (Altriviera) para títulos, `font-body` (Inter) para corpo
- `border-border` sempre (nunca `border-gray-X` ou `border-[#xxx]`)
- Usar MCP Supabase para migrations
- Idioma: pt-BR

---

### Task 1: Criar tabela `breeds` (Migration Supabase)

**Files:**
- Migration via Supabase MCP (project_id: `vyqhrmmhimrrmdufnzdn`)

**Produces:** Tabela `public.breeds` com RLS policies

- [ ] **Step 1: Aplicar migration `create_breeds_table`**

Usar `supabase_apply_migration` com:

```sql
CREATE TABLE IF NOT EXISTS public.breeds (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  farm_id UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(farm_id, name)
);

ALTER TABLE public.breeds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios da fazenda podem ver racas"
  ON public.breeds FOR SELECT
  USING (farm_id IN (SELECT farm_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Usuarios da fazenda podem inserir racas"
  ON public.breeds FOR INSERT
  WITH CHECK (farm_id IN (SELECT farm_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Usuarios da fazenda podem deletar racas"
  ON public.breeds FOR DELETE
  USING (farm_id IN (SELECT farm_id FROM public.profiles WHERE id = auth.uid()));
```

- [ ] **Step 2: Verificar migration aplicada**

```sql
SELECT * FROM public.breeds LIMIT 0;
```

---

### Task 2: Criar tabela `birth_details` (Migration Supabase)

**Files:**
- Migration via Supabase MCP

**Produces:** Tabela `public.birth_details` com RLS policies

- [ ] **Step 1: Aplicar migration `create_birth_details_table`**

```sql
CREATE TABLE IF NOT EXISTS public.birth_details (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  birth_id UUID NOT NULL REFERENCES public.births(id) ON DELETE CASCADE,
  breed_id UUID NOT NULL REFERENCES public.breeds(id),
  sex VARCHAR NOT NULL CHECK (sex IN ('macho', 'femea')),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(birth_id, breed_id, sex)
);

ALTER TABLE public.birth_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios da fazenda podem ver detalhes de nascimento"
  ON public.birth_details FOR SELECT
  USING (
    birth_id IN (
      SELECT b.id FROM public.births b
      JOIN public.profiles p ON b.farm_id = p.farm_id
      WHERE p.id = auth.uid()
    )
  );

CREATE POLICY "Usuarios da fazenda podem inserir detalhes de nascimento"
  ON public.birth_details FOR INSERT
  WITH CHECK (
    birth_id IN (
      SELECT b.id FROM public.births b
      JOIN public.profiles p ON b.farm_id = p.farm_id
      WHERE p.id = auth.uid()
    )
  );

CREATE POLICY "Usuarios da fazenda podem deletar detalhes de nascimento"
  ON public.birth_details FOR DELETE
  USING (
    birth_id IN (
      SELECT b.id FROM public.births b
      JOIN public.profiles p ON b.farm_id = p.farm_id
      WHERE p.id = auth.uid()
    )
  );
```

- [ ] **Step 2: Verificar**

```sql
SELECT * FROM public.birth_details LIMIT 0;
```

---

### Task 3: Adicionar `breed_ids` em `lots` (Migration Supabase)

**Files:**
- Migration via Supabase MCP

**Produces:** Coluna `breed_ids UUID[]` em `lots`

- [ ] **Step 1: Aplicar migration `add_breed_ids_to_lots`**

```sql
ALTER TABLE public.lots ADD COLUMN IF NOT EXISTS breed_ids UUID[] DEFAULT NULL;
```

- [ ] **Step 2: Verificar**

```sql
SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'lots' AND column_name = 'breed_ids';
```

---

### Task 4: Atualizar tipos TypeScript

**Files:**
- Modify: `src/types/index.ts`

**Produces:** Interfaces `Breed`, `BirthDetail`, `BirthDetailInput`, e campos atualizados em `BirthRecord`, `BirthInput`, `Lot`

- [ ] **Step 1: Adicionar interface `Breed`**

Inserir após a interface `Farm` (linha 8):

```typescript
export interface Breed {
  id: string;
  farm_id: string;
  name: string;
  created_at?: string;
}
```

- [ ] **Step 2: Adicionar interfaces `BirthDetail` e `BirthDetailInput`**

Inserir antes de `BirthRecord` (linha 342):

```typescript
export interface BirthDetail {
  id: string;
  birth_id: string;
  breed_id: string;
  sex: 'macho' | 'femea';
  quantity: number;
  created_at?: string;
}

export interface BirthDetailInput {
  breed_id: string;
  sex: 'macho' | 'femea';
  quantity: number;
}
```

- [ ] **Step 3: Atualizar `BirthRecord`**

Adicionar campo `details` (linha 350, após `quantity`):

```typescript
  details?: BirthDetail[];
```

- [ ] **Step 4: Atualizar `BirthInput`**

Substituir o campo `quantity` por `details`:

```typescript
export interface BirthInput {
  /** ID do pasto onde ocorreu o nascimento (obrigatório) */
  pasture_id: string;
  birth_date: string;
  details: BirthDetailInput[];
  notes?: string;
}
```

- [ ] **Step 5: Atualizar `Lot`**

Adicionar após `average_weight_kg` (linha 76):

```typescript
  breed_ids?: string[];
```

- [ ] **Step 6: Rodar typecheck**

```bash
npx tsc --noEmit
```

---

### Task 5: Criar serviço de raças (`breedService.ts`)

**Files:**
- Create: `src/features/settings/services/breedService.ts`

**Produces:** `breedService` com `getBreeds()`, `createBreed()`, `deleteBreed()`

- [ ] **Step 1: Criar arquivo**

```typescript
import { supabase } from '@/lib/supabase';
import type { Breed } from '@/types';

export const breedService = {
  async getBreeds(farmId: string): Promise<Breed[]> {
    const { data, error } = await supabase
      .from('breeds')
      .select('*')
      .eq('farm_id', farmId)
      .order('name');
    if (error) throw error;
    return data as Breed[];
  },

  async createBreed(farmId: string, name: string): Promise<Breed> {
    const { data, error } = await supabase
      .from('breeds')
      .insert({ farm_id: farmId, name: name.trim() })
      .select()
      .single();
    if (error) throw error;
    return data as Breed;
  },

  async deleteBreed(id: string): Promise<void> {
    const { error } = await supabase
      .from('breeds')
      .delete()
      .eq('id', id);
    if (error) throw error;
  },
};
```

---

### Task 6: Criar hook `useBreeds`

**Files:**
- Create: `src/features/settings/hooks/useBreeds.ts`

**Produces:** Hook `useBreeds` que gerencia CRUD de raças

- [ ] **Step 1: Criar arquivo**

```typescript
import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { breedService } from '../services/breedService';
import type { Breed } from '@/types';

export function useBreeds(farmId: string) {
  const [breeds, setBreeds] = useState<Breed[]>([]);
  const [loading, setLoading] = useState(false);

  const loadBreeds = useCallback(async () => {
    if (!farmId) return;
    setLoading(true);
    try {
      const data = await breedService.getBreeds(farmId);
      setBreeds(data);
    } catch (err: any) {
      toast.error('Erro ao carregar raças: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [farmId]);

  useEffect(() => {
    loadBreeds();
  }, [loadBreeds]);

  const createBreed = useCallback(async (name: string) => {
    try {
      await breedService.createBreed(farmId, name);
      toast.success('Raça adicionada.');
      await loadBreeds();
    } catch (err: any) {
      toast.error('Erro ao adicionar raça: ' + err.message);
      throw err;
    }
  }, [farmId, loadBreeds]);

  const deleteBreed = useCallback(async (id: string) => {
    try {
      await breedService.deleteBreed(id);
      toast.success('Raça removida.');
      await loadBreeds();
    } catch (err: any) {
      toast.error('Erro ao remover raça: ' + err.message);
      throw err;
    }
  }, [loadBreeds]);

  return { breeds, loading, createBreed, deleteBreed, refresh: loadBreeds };
}
```

---

### Task 7: Adicionar seção de raças no `FarmSettingsForm`

**Files:**
- Modify: `src/features/settings/components/FarmSettingsForm.tsx`

**Consumes:** `useBreeds` hook
**Produces:** UI de gerenciamento de raças na aba Fazenda

- [ ] **Step 1: Adicionar imports e interface**

No topo do arquivo, após o import de Farm:

```typescript
import { useBreeds } from '../hooks/useBreeds';
import { X } from 'lucide-react';
import type { Farm } from '../../../types';
```

- [ ] **Step 2: Adicionar hook no componente**

Dentro de `FarmSettingsForm`, no início da função:

```typescript
  const [newBreedName, setNewBreedName] = React.useState('');
  const { breeds, loading: breedsLoading, createBreed, deleteBreed } = useBreeds(farm?.id || '');
```

- [ ] **Step 3: Adicionar seção de raças no JSX**

Após o bloco do nome da fazenda e antes do botão de salvar, adicionar:

```tsx
        {/* Raças cadastradas */}
        <div className="space-y-3">
          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Raças da Fazenda
          </Label>

          {breeds.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {breeds.map((breed) => (
                <span
                  key={breed.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-secondary text-foreground text-sm font-medium rounded-[3px] border border-border"
                >
                  {breed.name}
                  <button
                    onClick={() => deleteBreed(breed.id)}
                    className="text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <X size={14} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {!breedsLoading && breeds.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma raça cadastrada.</p>
          )}

          <div className="flex gap-2">
            <Input
              type="text"
              value={newBreedName}
              onChange={(e) => setNewBreedName(e.target.value)}
              placeholder="Nome da raça (ex: Nelore)"
              className="text-sm"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newBreedName.trim()) {
                  createBreed(newBreedName).then(() => setNewBreedName(''));
                }
              }}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={!newBreedName.trim()}
              onClick={async () => {
                await createBreed(newBreedName);
                setNewBreedName('');
              }}
              className="shrink-0 font-bold text-xs"
            >
              ADICIONAR
            </Button>
          </div>
        </div>
```

- [ ] **Step 4: Rodar typecheck**

```bash
npx tsc --noEmit
```

---

### Task 8: Reformular `BirthFormModal` com tabela de detalhes raça+sexo

**Files:**
- Modify: `src/features/herd/components/BirthFormModal.tsx`

**Consumes:** `Breed[]` (raças da fazenda), tipos `BirthInput`, `BirthDetailInput`
**Produces:** Formulário com tabela editável de linhas raça+sexo+quantidade

- [ ] **Step 1: Reescrever o componente**

Substituir TODO o conteúdo do arquivo por:

```tsx
import React, { useState, useEffect } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { CalfIcon } from '@/components/icons/CalfIcon';
import { Plus, Trash2 } from 'lucide-react';
import type { BirthInput, BirthDetailInput, Breed } from '@/types';

interface BirthFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: BirthInput) => Promise<void>;
  pastures: { id: string; name: string }[];
  breeds: Breed[];
  isSubmitting: boolean;
}

interface DetailRow {
  key: string;
  breed_id: string;
  sex: 'macho' | 'femea';
  quantity: number;
}

let rowCounter = 0;
const newRow = (): DetailRow => ({
  key: String(++rowCounter),
  breed_id: '',
  sex: 'macho',
  quantity: 0,
});

export const BirthFormModal: React.FC<BirthFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  pastures,
  breeds,
  isSubmitting,
}) => {
  const [birthDate, setBirthDate] = useState('');
  const [pastureId, setPastureId] = useState('');
  const [notes, setNotes] = useState('');
  const [details, setDetails] = useState<DetailRow[]>([newRow()]);

  useEffect(() => {
    if (isOpen) {
      setBirthDate(new Date().toISOString().split('T')[0]);
      setPastureId('');
      setNotes('');
      setDetails([newRow()]);
    }
  }, [isOpen]);

  const updateDetail = (index: number, field: keyof DetailRow, value: string | number) => {
    setDetails((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const removeDetail = (index: number) => {
    if (details.length === 1) return;
    setDetails((prev) => prev.filter((_, i) => i !== index));
  };

  const addDetail = () => {
    setDetails((prev) => [...prev, newRow()]);
  };

  const totalQuantity = details.reduce((sum, d) => sum + (d.quantity || 0), 0);
  const isValid = birthDate && pastureId && details.length > 0 &&
    details.every(d => d.breed_id && d.quantity > 0) &&
    new Date(birthDate) <= new Date();

  const handleSubmit = async () => {
    if (!isValid) return;

    const detailInputs: BirthDetailInput[] = details.map(d => ({
      breed_id: d.breed_id,
      sex: d.sex,
      quantity: d.quantity,
    }));

    const input: BirthInput = {
      birth_date: birthDate,
      pasture_id: pastureId,
      details: detailInputs,
      notes: notes || undefined,
    };

    await onSubmit(input);
    onClose();
  };

  const isDateInvalid = birthDate ? new Date(birthDate) > new Date() : false;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-lg border-border bg-card">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-none bg-signal/10 flex items-center justify-center">
              <CalfIcon size={20} className="text-signal" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">
                Registrar Nascimento
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Registre nascimentos com detalhamento por raça e sexo.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Data do nascimento */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              DATA DO NASCIMENTO
            </Label>
            <Input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="rounded-none"
            />
            {isDateInvalid && (
              <p className="text-xs text-destructive mt-1 font-semibold">
                A data não pode ser futura.
              </p>
            )}
          </div>

          {/* Pasto */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              PASTO
            </Label>
            <Select value={pastureId} onValueChange={setPastureId}>
              <SelectTrigger className="w-full rounded-none">
                <SelectValue placeholder="Selecione o pasto do nascimento" />
              </SelectTrigger>
              <SelectContent>
                {pastures.map(pasture => (
                  <SelectItem key={pasture.id} value={pasture.id}>
                    {pasture.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Detalhes: Raça + Sexo + Quantidade */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              DETALHAMENTO RAÇA + SEXO
            </Label>

            <div className="space-y-2">
              {details.map((row, index) => (
                <div key={row.key} className="flex items-center gap-2">
                  <Select
                    value={row.breed_id}
                    onValueChange={(v) => updateDetail(index, 'breed_id', v)}
                  >
                    <SelectTrigger className="flex-1 rounded-none h-9 text-sm">
                      <SelectValue placeholder="Raça" />
                    </SelectTrigger>
                    <SelectContent>
                      {breeds.map(b => (
                        <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={row.sex}
                    onValueChange={(v) => updateDetail(index, 'sex', v as 'macho' | 'femea')}
                  >
                    <SelectTrigger className="w-[110px] rounded-none h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="macho">Macho</SelectItem>
                      <SelectItem value="femea">Fêmea</SelectItem>
                    </SelectContent>
                  </Select>

                  <Input
                    type="number"
                    min={1}
                    value={row.quantity || ''}
                    onChange={(e) => updateDetail(index, 'quantity', Number(e.target.value))}
                    placeholder="Qtd"
                    className="w-[70px] rounded-none h-9 text-sm text-center"
                  />

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeDetail(index)}
                    disabled={details.length === 1}
                    className="h-9 w-9 text-destructive shrink-0"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={addDetail}
              className="mt-2 w-full border-dashed border-border text-foreground rounded-none font-bold text-xs"
            >
              <Plus size={14} className="mr-1" />
              ADICIONAR RAÇA
            </Button>

            {totalQuantity > 0 && (
              <p className="text-sm font-bold text-signal mt-2">
                Total: {totalQuantity} {totalQuantity === 1 ? 'bezerro' : 'bezerros'}
              </p>
            )}
          </div>

          {/* Observações */}
          <div>
            <Label className="text-[0.7rem] font-extrabold uppercase tracking-[0.1em] text-foreground mb-2 block">
              OBSERVAÇÕES (OPCIONAL)
            </Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observações adicionais"
              className="rounded-none min-h-[80px]"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-border">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="font-bold text-xs rounded-none"
          >
            CANCELAR
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || !isValid}
            className="font-bold text-xs rounded-none"
          >
            {isSubmitting ? 'REGISTRANDO...' : 'REGISTRAR NASCIMENTO'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
```

- [ ] **Step 2: Rodar typecheck**

```bash
npx tsc --noEmit
```

---

### Task 9: Atualizar `useBirths` para novo fluxo de registro

**Files:**
- Modify: `src/features/herd/hooks/useBirths.ts`

**Consumes:** Tipos `BirthInput`, `BirthDetailInput`
**Produces:** `registerBirth()` atualizado com INSERTs em `birth_details`

- [ ] **Step 1: Reescrever `registerBirth`**

Substituir a função `registerBirth` (linhas 20-84) por:

```typescript
  const registerBirth = useCallback(async (input: BirthInput) => {
    if (!profile) throw new Error('Usuário não autenticado');
    if (!input.pasture_id) throw new Error('Pasto é obrigatório');
    if (!input.details || input.details.length === 0) throw new Error('Pelo menos uma raça deve ser informada');
    setIsSubmitting(true);
    try {
      const totalQuantity = input.details.reduce((sum, d) => sum + d.quantity, 0);

      // 1. Buscar nome do pasto para criar nome do lote de bezerros
      const { data: pasture } = await supabase
        .from('pastures')
        .select('name')
        .eq('id', input.pasture_id)
        .single();
      const lotName = `Bezerros - ${pasture?.name || 'Desconhecido'}`;

      // 2. Encontrar ou criar lote de bezerros no pasto
      let { data: existingLot } = await supabase
        .from('lots')
        .select('id, animal_count, breed_ids')
        .eq('pasture_id', input.pasture_id)
        .eq('name', lotName)
        .maybeSingle();

      // Coletar breed_ids únicos do input
      const inputBreedIds = [...new Set(input.details.map(d => d.breed_id))];

      if (!existingLot) {
        // Criar novo lote de bezerros
        const { data: newLot, error: createError } = await supabase
          .from('lots')
          .insert({
            name: lotName,
            pasture_id: input.pasture_id,
            farm_id: farmId,
            animal_count: totalQuantity,
            animal_category: 'bezerro',
            breed_ids: inputBreedIds,
          })
          .select()
          .single();
        if (createError) throw createError;
        existingLot = newLot as { id: string; animal_count: number; breed_ids?: string[] };
      } else {
        // Incrementar quantidade e mergear breed_ids
        const novaQuantidade = (existingLot.animal_count || 0) + totalQuantity;
        const existingBreedIds = existingLot.breed_ids || [];
        const mergedBreedIds = [...new Set([...existingBreedIds, ...inputBreedIds])];
        const { error: updateError } = await supabase
          .from('lots')
          .update({ animal_count: novaQuantidade, breed_ids: mergedBreedIds })
          .eq('id', existingLot.id);
        if (updateError) throw updateError;
      }

      // 3. Registrar nascimento
      const { data: birth, error } = await supabase
        .from('births')
        .insert({
          pasture_id: input.pasture_id,
          lot_id: existingLot.id,
          birth_date: input.birth_date,
          quantity: totalQuantity,
          notes: input.notes || null,
          farm_id: farmId,
          registered_by: profile.id,
          registered_by_name: profile.full_name,
        })
        .select()
        .single();
      if (error) throw error;

      // 4. Inserir detalhes (raça + sexo)
      const detailInserts = input.details.map(d => ({
        birth_id: birth.id,
        breed_id: d.breed_id,
        sex: d.sex,
        quantity: d.quantity,
      }));

      const { error: detailsError } = await supabase
        .from('birth_details')
        .insert(detailInserts);
      if (detailsError) throw detailsError;

      await refresh();
    } finally {
      setIsSubmitting(false);
    }
  }, [farmId, profile, refresh]);
```

- [ ] **Step 2: Atualizar `revertBirth` para lidar com birth_details e breed_ids**

Substituir a função `revertBirth` (linhas 86-95) por:

```typescript
  const revertBirth = useCallback(async (id: string) => {
    setIsSubmitting(true);
    try {
      // Buscar dados do nascimento antes de deletar
      const { data: birth } = await supabase
        .from('births')
        .select('lot_id, quantity')
        .eq('id', id)
        .single();

      // Deletar detalhes primeiro (ON DELETE CASCADE faria, mas ser explícito)
      const { error: detailsError } = await supabase
        .from('birth_details')
        .delete()
        .eq('birth_id', id);
      if (detailsError) throw detailsError;

      // Deletar o nascimento
      const { error } = await supabase
        .from('births')
        .delete()
        .eq('id', id);
      if (error) throw error;

      // Decrementar animal_count do lote
      if (birth?.lot_id) {
        const { data: lot } = await supabase
          .from('lots')
          .select('animal_count')
          .eq('id', birth.lot_id)
          .single();

        if (lot) {
          const newCount = Math.max(0, (lot.animal_count || 0) - (birth.quantity || 0));
          await supabase
            .from('lots')
            .update({ animal_count: newCount })
            .eq('id', birth.lot_id);
        }
      }

      await refresh();
    } finally {
      setIsSubmitting(false);
    }
  }, [refresh]);
```

- [ ] **Step 3: Rodar typecheck**

```bash
npx tsc --noEmit
```

---

### Task 10: Atualizar `herdService.ts` para suportar `breed_ids`

**Files:**
- Modify: `src/features/herd/services/herdService.ts`

- [ ] **Step 1: Adicionar `breed_ids` no `LotInput`**

Na interface `LotInput` (linhas 3-12), adicionar:

```typescript
  breed_ids?: string[];
```

- [ ] **Step 2: Rodar typecheck**

---

### Task 11: Adicionar campo de raças no `LotForm`

**Files:**
- Modify: `src/features/herd/components/LotForm.tsx`

**Consumes:** `Breed[]` (raças da fazenda)
**Produces:** Campo multi-select de raças no formulário de lote

- [ ] **Step 1: Adicionar import de `Breed`**

No import de tipos (linha 23), substituir:

```typescript
import type { Lot, Pasture, Supplement } from '@/types';
```

Por:

```typescript
import type { Lot, Pasture, Supplement, Breed } from '@/types';
```

- [ ] **Step 2: Adicionar props `breeds` e estado `breedIds`**

Na interface `LotFormProps`, adicionar:

```typescript
  breeds: Breed[];
```

No estado do componente, adicionar após `supplementId`:

```typescript
  const [breedIds, setBreedIds] = useState<string[]>([]);
```

E adicionar `breeds` na desestruturação de props (linha 41-42):

```typescript
export const LotForm: React.FC<LotFormProps> = ({
  isOpen,
  onClose,
  editingLot,
  pastures,
  supplements,
  breeds,
  farmId,
  onSave,
}) => {
```

No `useEffect`, adicionar:

```typescript
      setBreedIds(editingLot.breed_ids || []);
```

E no else (reset):

```typescript
      setBreedIds([]);
```

- [ ] **Step 3: Adicionar toggle de raça**

```typescript
  const toggleBreed = (breedId: string) => {
    setBreedIds((prev) =>
      prev.includes(breedId) ? prev.filter((id) => id !== breedId) : [...prev, breedId]
    );
  };
```

- [ ] **Step 4: Passar `breed_ids` no submit**

Em `handleSubmit`, adicionar ao objeto de dados:

```typescript
          breed_ids: breedIds.length > 0 ? breedIds : undefined,
```

Tanto no `herdService.update` quanto no `herdService.create`.

- [ ] **Step 5: Adicionar seção de raças no JSX**

Após a linha do suplemento (SelectContent fechando) e antes do botão submit, adicionar:

```tsx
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
                    breedIds.includes(breed.id)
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
```

- [ ] **Step 6: Rodar typecheck**

---

### Task 12: Atualizar `HerdPage.tsx` para passar `breeds` e novo `BirthFormModal`

**Files:**
- Modify: `src/features/herd/components/HerdPage.tsx`

- [ ] **Step 1: Adicionar import de `Breed`, `useEffect`, `useState` e `supabase`**

Adicionar nos imports existentes:

```typescript
import type { Lot, Profile, Breed } from '@/types';
```

(useState e useEffect já estão importados de react)

- [ ] **Step 2: Carregar breeds com useEffect**

Adicionar após o `useBirths` hook:

```typescript
  const [breeds, setBreeds] = useState<Breed[]>([]);

  useEffect(() => {
    const loadBreeds = async () => {
      if (!profile?.farm_id) return;
      const { supabase } = await import('@/lib/supabase');
      const { data } = await supabase
        .from('breeds')
        .select('*')
        .eq('farm_id', profile.farm_id)
        .order('name');
      if (data) setBreeds(data as Breed[]);
    };
    loadBreeds();
  }, [profile?.farm_id]);
```

- [ ] **Step 3: Passar `breeds` para `BirthFormModal`**

```tsx
      <BirthFormModal
        isOpen={isBirthModalOpen}
        onClose={() => setIsBirthModalOpen(false)}
        onSubmit={registerBirth}
        pastures={pastures}
        breeds={breeds}
        isSubmitting={birthsLoading}
      />
```

- [ ] **Step 4: Passar `breeds` para `LotForm`**

```tsx
      <LotForm
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingLot(null);
        }}
        editingLot={editingLot}
        pastures={pastures}
        supplements={supplements}
        breeds={breeds}
        farmId={profile?.farm_id || ''}
        onSave={refreshLots}
      />
```

- [ ] **Step 5: Rodar typecheck**

---

### Task 13: Atualizar `BirthHistoryTab` para mostrar breakdown raça+sexo

**Files:**
- Modify: `src/features/herd/components/BirthHistoryTab.tsx`

- [ ] **Step 1: Adicionar coluna "Detalhes" na tabela**

Substituir a coluna "Qtd" (linhas 197-198) por uma coluna combinada:

Na seção `TableHeader`, substituir:

```tsx
                              <TableHead className="font-bold text-right w-20">Qtd</TableHead>
```

Por:

```tsx
                              <TableHead className="font-bold text-right w-20">Qtd</TableHead>
                              <TableHead className="font-bold">Detalhes</TableHead>
```

Na seção `TableBody`, após a célula de quantidade:

```tsx
                                <TableCell className="text-sm text-muted-foreground py-3">
                                  {record.details && record.details.length > 0
                                    ? record.details.map((d, i) => (
                                        <span key={i} className="inline-block mr-2">
                                          {d.quantity}x {d.sex === 'macho' ? 'M' : 'F'}
                                        </span>
                                      ))
                                    : '—'}
                                </TableCell>
```

- [ ] **Step 2: Rodar typecheck**

---

### Task 14: Verificação final — typecheck + lint + build

- [ ] **Step 1: Rodar typecheck completo**

```bash
npx tsc --noEmit
```

- [ ] **Step 2: Rodar lint**

```bash
npm run lint
```

- [ ] **Step 3: Rodar build**

```bash
npm run build
```

---

### Task 15: Commit final

- [ ] **Step 1: Commit**

```bash
git add .
git commit -m "feat: adiciona raças por fazenda e detalhamento raça+sexo em nascimentos"
```
