# Spec: Raças e Detalhamento de Nascimentos

**Data:** 2026-07-27
**Status:** Aprovado
**Contexto:** O sistema atualmente registra nascimentos apenas com quantidade total, sem diferenciar raça ou sexo. Esta spec adiciona suporte a raças (gerenciadas por fazenda), múltiplas combinações raça+sexo por registro de nascimento, e raças nos lotes.

---

## 1. Banco de Dados

### 1.1 Nova tabela: `breeds`

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | UUID | PK, DEFAULT gen_random_uuid() |
| `farm_id` | UUID | FK → farms.id, NOT NULL |
| `name` | TEXT | NOT NULL (ex: "Nelore", "Angus") |
| `created_at` | TIMESTAMPTZ | DEFAULT now() |

- RLS: usuários da mesma `farm_id` podem SELECT/INSERT/DELETE
- CONSTRAINT: `UNIQUE(farm_id, name)` para evitar duplicatas por fazenda

### 1.2 Nova tabela: `birth_details`

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | UUID | PK, DEFAULT gen_random_uuid() |
| `birth_id` | UUID | FK → births.id, ON DELETE CASCADE, NOT NULL |
| `breed_id` | UUID | FK → breeds.id, NOT NULL |
| `sex` | VARCHAR | NOT NULL, CHECK IN ('macho', 'femea') |
| `quantity` | INTEGER | NOT NULL, CHECK > 0 |
| `created_at` | TIMESTAMPTZ | DEFAULT now() |

- RLS: herdado via `birth_id` → `births.farm_id`
- CONSTRAINT: `UNIQUE(birth_id, breed_id, sex)` — evita duplicatas de mesma raça+sexo no mesmo nascimento

### 1.3 Alteração em `lots`

Adicionar coluna:
- `breed_ids` — `UUID[]` DEFAULT NULL — array de FK para breeds.id, permite múltiplas raças por lote

### 1.4 Alteração em `births`

Manter o campo `quantity` existente (será populado com o SUM dos birth_details no INSERT). Isso mantém compatibilidade com queries existentes que leem `births.quantity`.

---

## 2. Tipos TypeScript

### 2.1 Novos tipos

```typescript
interface Breed {
  id: string;
  farm_id: string;
  name: string;
  created_at?: string;
}

interface BirthDetail {
  id: string;
  birth_id: string;
  breed_id: string;
  sex: 'macho' | 'femea';
  quantity: number;
  created_at?: string;
}

interface BirthDetailInput {
  breed_id: string;
  sex: 'macho' | 'femea';
  quantity: number;
}
```

### 2.2 Tipos alterados

```typescript
interface BirthInput {
  farm_id: string;
  pasture_id: string;
  birth_date: string;
  details: BirthDetailInput[];  // NOVO - múltiplas linhas raça+sexo
  notes?: string;
}

interface BirthRecord {
  // ... campos existentes ...
  details?: BirthDetail[];  // NOVO - populado no SELECT com JOIN
}

interface Lot {
  // ... campos existentes ...
  breed_ids?: string[];  // NOVO
}
```

---

## 3. Migrations Supabase

### Migration 1: Criar tabela `breeds`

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

### Migration 2: Criar tabela `birth_details`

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
```

### Migration 3: Adicionar `breed_ids` em `lots`

```sql
ALTER TABLE public.lots ADD COLUMN IF NOT EXISTS breed_ids UUID[] DEFAULT NULL;
```

---

## 4. UI

### 4.1 SettingsPage > Aba "Fazenda" — Nova Seção "Raças"

**Localização:** `src/features/settings/components/SettingsPage.tsx` (aba existente "Fazenda")

**Componentes:**
- Nova seção abaixo das configurações existentes (peso do saco, capacidade do veículo)
- Tabela listando raças cadastradas (nome + botão excluir)
- Input + botão "Adicionar Raça" para cadastrar nova
- Confirmação antes de excluir raça (alerta se estiver em uso em lotes ou nascimentos)

**Hook/Service:** Novo `useBreeds` hook em `src/features/settings/hooks/` ou compartilhado

### 4.2 BirthFormModal — Reformulado

**Localização:** `src/features/herd/components/BirthFormModal.tsx`

**Campos existentes (mantidos):**
- Data do nascimento
- Pasto (select)
- Observações (textarea)

**Campos removidos:**
- Quantidade (substituído pelo SUM dos detalhes)

**Novo: Tabela de detalhes raça+sexo**
- Tabela editável com colunas: Raça (select), Sexo (select: Macho/Fêmea), Quantidade (number)
- Botão "+ Adicionar linha" abaixo da tabela
- Botão "X" para remover linha
- Rodapé mostrando "Total: X bezerros" (somatório automático)
- Validação: pelo menos 1 linha, quantidade > 0 em cada linha

### 4.3 LotForm — Adicionar campo Raças

**Localização:** `src/features/herd/components/LotForm.tsx` e `BulkLotForm.tsx`

**Novo campo:**
- Multi-select de raças (tags/chips selecionáveis)
- Renderizar raças do lote como Badges no card/tabela de lotes
- Exibir na listagem de lotes como tags informativas

### 4.4 BirthHistoryTab — Atualizar exibição

**Localização:** `src/features/herd/components/BirthHistoryTab.tsx`

- Na linha expandida ou coluna adicional, mostrar o breakdown de raça+sexo por registro
- Ex: "5 Nelore (M), 4 Angus (F)"

---

## 5. Lógica de Registro de Nascimento

### 5.1 Fluxo `registerBirth()` (useBirths.ts)

1. Validar dados (data, pasto, pelo menos 1 detail com quantity > 0)
2. Calcular `total_quantity = SUM(details[].quantity)`
3. Inserir na tabela `births` com `quantity = total_quantity`
4. Para cada `detail`, inserir em `birth_details` (birth_id, breed_id, sex, quantity)
5. Criar/atualizar lote "Bezerros - {Nome do Pasto}":
   - Se lote não existe: criar com `animal_category = 'bezerro'`, `animal_count = total_quantity`, `breed_ids = [todas as raças dos details]`
   - Se lote já existe: incrementar `animal_count`, mergear `breed_ids` (array union)
6. Retornar sucesso

### 5.2 Fluxo `revertBirth()` (useBirths.ts)

1. Deletar `birth_details` vinculados (ON DELETE CASCADE já cobre, mas fazer explicitamente)
2. Decrementar `animal_count` do lote vinculado
3. Remover `breed_ids` do lote se nenhum outro nascimento usa aquela raça (opcional — simplificar: manter as raças no lote)

---

## 6. Serviços Supabase

### 6.1 `breedService.ts` (novo)

```typescript
getBreeds(farmId: string): Promise<Breed[]>
createBreed(farmId: string, name: string): Promise<Breed>
deleteBreed(id: string): Promise<void>
```

### 6.2 `birthService.ts` (alterado)

- `registerBirth()`: transação com INSERT em births + INSERT múltiplos em birth_details
- `revertBirth()`: DELETE birth_details + UPDATE birth + UPDATE lot
- `getBirths()`: JOIN com birth_details + breeds para popular os detalhes

---

## 7. Regras do DESIGN.md

- **Cores:** todas as cores via tokens semânticos Tailwind (`bg-primary`, `text-foreground`, `bg-secondary`, `border-border`, `text-muted-foreground`, `bg-destructive`, `text-primary-foreground`)
- **Raio:** `rounded-none` (padrão Máxima = 0px). Badges: `rounded-[3px]`. Avatares/ícones circulares: `rounded-full`.
- **Fontes:** `font-display` para títulos (Altriviera), `font-body` para corpo (Inter)
- **Botões:** square (0px radius), padding 12px 24px, 18px Inter weight 500
- **Inputs:** fundo branco, borda 0.5px dashed
- **Cards:** borda hairline, sem sombra
- **Espaçamento:** usar tokens de spacing do DESIGN.md (xs=4px, sm=8px, md=16px, lg=24px, xl=32px, xxl=48px)
- **Nunca usar hex codes hardcoded** (`bg-[#xxx]`, `text-[#xxx]`, `border-[#xxx]`)

---

## 8. Testes

- Testar criação de raça com nome duplicado (UNIQUE constraint)
- Testar exclusão de raça em uso (FK constraint — deve falhar ou soft-check no frontend)
- Testar registro de nascimento com múltiplas combinações raça+sexo
- Testar reversão de nascimento
- Testar criação/update de lote com breed_ids merge

---

## 9. Dependências e Ordem de Implementação

1. **Migration 1:** Criar tabela `breeds` + RLS
2. **Migration 2:** Criar tabela `birth_details` + RLS
3. **Migration 3:** Adicionar `breed_ids` em `lots`
4. **Types:** Atualizar `src/types/index.ts`
5. **Serviço:** Criar `breedService.ts`
6. **UI Settings:** Adicionar seção de raças na SettingsPage
7. **UI Births:** Reformular BirthFormModal com tabela de detalhes
8. **UI Lotes:** Adicionar campo de raças no LotForm e BulkLotForm
9. **UI Histórico:** Atualizar BirthHistoryTab para mostrar breakdown
10. **Lógica:** Atualizar useBirths.ts para novo fluxo
11. **Testes:** Adicionar testes para os novos fluxos
