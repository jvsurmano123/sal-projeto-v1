# Plano de Unificação — App Sal → Banco do Painel

## Estratégia: Manter banco do Painel como base, importar App Sal, auth unificado com RBAC

**Data**: 2026-05-27
**Versão**: 1.0

---

## Índice

1. [Visão Geral da Estratégia](#1-visão-geral-da-estratégia)
2. [Estado Atual dos 2 Bancos](#2-estado-atual-dos-2-bancos)
3. [Migração de auth.users](#3-migração-de-authusers)
4. [Alterações no Schema do Painel](#4-alterações-no-schema-do-painel)
5. [Migração de Dados — Tabela por Tabela](#5-migração-de-dados--tabela-por-tabela)
6. [Sistema RBAC Unificado](#6-sistema-rbac-unificado)
7. [Políticas RLS](#7-políticas-rls)
8. [Adaptações no Código dos Apps](#8-adaptações-no-código-dos-apps)
9. [Cronograma](#9-cronograma)
10. [Plano de Rollback](#10-plano-de-rollback)
11. [Validação](#11-validação)

---

## 1. Visão Geral da Estratégia

### Princípio

```
BANCO DO PAINEL (miscreleiftjmzkmtyyh) — permanece como base

   ANTES                              DEPOIS
┌──────────────────────┐     ┌──────────────────────────────────────┐
│ Tabelas do Painel    │     │ Tabelas do Painel (mantidas)         │
│ (24 tabelas)         │     │ + Tabelas do App Sal (adicionadas)   │
│                      │     │ + Colunas enriquecidas               │
│ auth.users (painel)  │     │ auth.users (unificado painel+appsal) │
│ profiles (simples)   │     │ profiles (com RBAC)                  │
│ farms (10)           │     │ farms (10 + 4 do App Sal)            │
└──────────────────────┘     └──────────────────────────────────────┘
         ▲                                  ▲
         │                                  │
   ┌──────────┐                       ┌──────────┐
   │ App Sal  │  (vyqhrm...)          │ App Sal  │  (mesmo banco)
   │ banco    │───dados migram──►     │ Painel   │───aponta pra cá
   │ próprio  │                       │ unificado│
   └──────────┘                       └──────────┘
```

### O que NÃO acontece
- Nenhum dado do Painel é perdido ou alterado
- Nenhum código do Painel é quebrado (tabelas existentes mantêm nomes)
- O App Sal antigo continua funcionando até o switch final
- Nada é deletado do App Sal até a validação completa

### O que ACONTECE
- auth.users do App Sal são importados para o auth.users do Painel
- Tabelas do App Sal são criadas no banco do Painel
- Dados do App Sal (~986 registros) são migrados com IDs mapeados
- `profiles` do Painel ganha campos de RBAC (`role`, `full_name`, `farm_id`)
- App Sal é reconfigurado para apontar para o banco do Painel
- Ambos os apps passam a compartilhar auth, dados e RLS

---

## 2. Estado Atual dos 2 Bancos

### 2.1 Projeto Painel — `miscreleiftjmzkmtyyh`

**Organização**: Maxima Agronegócios (kgkvabnbppeeydhhfzic)
**Região**: us-east-1
**Acesso MCP**: `supabase2`

**Tabelas existentes com dados:**

| Tabela | Registros | Função |
|---|---|---|
| `farms` | 10 | Fazendas (id, nome, user_id, created_at) |
| `profiles` | 0 | Perfis (id, email, farm_name, whatsapp_number) |
| `pastures` | ~5 | Pastos com dados agronômicos ricos (23 colunas) |
| `pasture_data` | 165 | Dados mensais de pastagem por fazenda |
| `confinement_data` | 8 | Dados de confinamento (37 colunas) |
| `replacement_data` | 3 | Reposição de animais |
| `financial_accounts` | 611 | Plano de contas hierárquico |
| `financial_entries` | 2.481 | Lançamentos orçado vs realizado |
| `cost_centers` | 0 | Centros de custo |
| `salt_formulas` | 14 | Fórmulas de sal mineral |
| `salt_formula_ingredients` | 300 | Ingredientes das fórmulas |
| `salt_consumption_records` | 0 | Registro de consumo (nunca usado) |
| `goals` | 0 | Metas de pastagem/confinamento |
| `farm_goals` | 0 | Metas detalhadas |
| `closing_scale` | 0 | Escala de fechamento |
| `action_plans` | 9 | Planos de ação |
| `team_members` | 1 | Equipe |
| `rainfall_entries` | 0 | Chuvas |
| `reconciliation_sessions` | 0 | Sessões de IA |
| `reconciliation_items` | 0 | Itens reconciliados |
| `agent_config` | 1 | Config do agente IA |
| `whatsapp_messages` | 45 | ⚠️ RLS desabilitado |
| `whatsapp_numbers` | 0 | ⚠️ RLS desabilitado |

### 2.2 Projeto App Sal — `vyqhrmmhimrrmdufnzdn`

**Organização**: nqnevspggpqgjrzrdozn
**Região**: sa-east-1
**Acesso MCP**: `supabase`

**Tabelas existentes com dados:**

| Tabela | Registros | Função |
|---|---|---|
| `farms` | 4 | Fazendas (id, name, owner_id, bag_weight_kg, vehicle_capacity_kg) |
| `profiles` | 15 | Perfis com RBAC (role: admin/foreman/cowboy/supplementer/controller) |
| `retiros` | 13 | Agrupamento regional de pastos |
| `pastures` | 434 | Pastos com GeoJSON e retiro_id |
| `supplements` | 8 | Fórmulas de suplemento |
| `lots` | 79 | Lotes de animais vinculados a pasto |
| `reservoirs` | 0 | Reservatórios de sal |
| `distributions` | 157 | Entregas de sal com checklist e fotos |
| `transferencias` | 154 | Transferências de lotes entre pastos |
| `transferencias_aprovacoes` | 28 | Aprovações de transferência |
| `retiro_capatazes` | 12 | Vínculo capataz ↔ retiro |
| `notificacoes` | 82 | Notificações de transferência |
| `pasture_bloqueios` | 0 | Bloqueio de pasto (modo campo) |
| `sync_logs` | 0 | Log de sincronização offline |

### 2.3 Sobreposição Identificada

| Entidade | Painel | App Sal | Ação |
|---|---|---|---|
| Fazendas | 10 | 4 | Adicionar colunas no Painel, migrar App Sal |
| Perfis | 0 (schema simples) | 15 (schema RBAC) | Enriquecer Painel com RBAC |
| Pastos | ~5 (agronômicos) | 434 (GeoJSON) | Adicionar retiro_id, migrar App Sal |
| Fórmulas | 14 (com ingredientes) | 8 (simples) | Migrar supplements → salt_formulas |
| Consumo | 0 (nunca usado) | 157 (com checklist) | Criar distributions, depreciar salt_consumption_records |
| Retiros | Não existe (texto livre) | 13 (entidade) | Criar tabela retiros |
| Lotes | Não existe | 79 | Criar tabela lots |
| Transferências | Não existe | 154 | Criar tabela transferencias |
| Notificações | Não existe | 82 | Criar tabela notificacoes |

---

## 3. Migração de auth.users

### 3.1 Diagnóstico

Dois conjuntos de `auth.users` em organizações Supabase diferentes:
- **Painel**: ~5-10 usuários (estimado — `profiles` tem 0 rows mas `farms` tem `user_id` populado, então auth.users existem)
- **App Sal**: 15 usuários (15 profiles → 15 auth.users)

Alguns usuários podem ser as mesmas pessoas com email em ambos os projetos.

### 3.2 Passo a passo

**Passo 1: Listar usuários existentes no Painel**

```sql
-- Rodar no projeto Painel (miscreleiftjmzkmtyyh)
SELECT id, email, created_at, last_sign_in_at
FROM auth.users
ORDER BY created_at;
```

**Passo 2: Exportar usuários do App Sal**

```bash
# Via Supabase CLI
supabase link --project-ref vyqhrmmhimrrmdufnzdn
supabase users export --output users_appsal.json
```

**Passo 3: Script de unificação (Node.js)**

```javascript
// merge_users.js
const painelUsers = require('./users_painel.json');
const appsalUsers = require('./users_appsal.json');

const userMap = new Map(); // email → { painel_id, appsal_id, novo_id }

// Passo 1: Painel users = fonte primária
for (const u of painelUsers) {
  userMap.set(u.email, {
    email: u.email,
    painel_id: u.id,
    appsal_id: null,
    // Mantém o ID do Painel como ID canônico
    novo_id: u.id
  });
}

// Passo 2: App Sal users
for (const u of appsalUsers) {
  const existing = userMap.get(u.email);
  if (existing) {
    // Mesmo email = mesmo usuário → mapeia os 2 IDs
    existing.appsal_id = u.id;
    console.log(`Duplicata: ${u.email} → painel=${existing.painel_id}, appsal=${u.id}`);
  } else {
    // Novo usuário → será importado no Painel
    userMap.set(u.email, {
      email: u.email,
      painel_id: null,
      appsal_id: u.id,
      novo_id: u.id  // mantém UUID original do App Sal
    });
  }
}

// Gera de-para para migração de dados
const dePara = [];
for (const [email, entry] of userMap) {
  dePara.push({
    email,
    id_original_painel: entry.painel_id,
    id_original_appsal: entry.appsal_id,
    id_unificado: entry.novo_id
  });
}

// Salva de-para
require('fs').writeFileSync('de_para_usuarios.json', JSON.stringify(dePara, null, 2));
console.log(`Total unificado: ${dePara.length} usuários`);
```

**Passo 4: Importar usuários novos no Painel**

```bash
# Filtra apenas usuários que NÃO existem no Painel
# (painel_id === null no de-para)
node filter_new_users.js

# Importa no projeto Painel
supabase link --project-ref miscreleiftjmzkmtyyh
supabase users import --file users_novos.json
```

**Passo 5: Atualizar tabela de-para após import**

Após import, os UUIDs mantidos são os do App Sal para novos usuários. O script de migração de dados usa `de_para_usuarios.json` para mapear `appsal.profiles.user_id` → `painel.auth.users.id`.

### 3.3 Tabela de-para final (exemplo)

```sql
-- Criar no banco do Painel para uso durante migração
CREATE TABLE _migracao_usuarios (
  email text,
  id_painel uuid,      -- ID no auth.users do Painel (se existia)
  id_appsal uuid,       -- ID no auth.users do App Sal
  id_unificado uuid PRIMARY KEY  -- ID canônico pós-unificação
);

-- Inserir registros do JSON
-- Exemplo:
-- email                    | id_painel | id_appsal | id_unificado
-- joao@maxima.com          | abc-123   | null      | abc-123      (já existia)
-- maria@maxima.com         | def-456   | ghi-789   | def-456      (duplicata, mantém painel)
-- pedro@maxima.com         | null      | jkl-012   | jkl-012      (novo, do App Sal)
```

---

## 4. Alterações no Schema do Painel

### 4.1 Colunas novas em tabelas existentes

```sql
-- ============================================================
-- 4.1.1 Enriquecer farms
-- ============================================================
ALTER TABLE public.farms
  ADD COLUMN IF NOT EXISTS bag_weight_kg double precision DEFAULT 30,
  ADD COLUMN IF NOT EXISTS vehicle_capacity_kg double precision DEFAULT 1000,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- ============================================================
-- 4.1.2 Enriquecer profiles (adicionar RBAC)
-- ============================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS farm_id uuid REFERENCES public.farms(id),
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'viewer'
    CHECK (role IN ('admin','controller','foreman','cowboy','supplementer','viewer')),
  ADD COLUMN IF NOT EXISTS theme_preference text DEFAULT 'light'
    CHECK (theme_preference IN ('light','dark','auto'));

-- Migrar farm_name (text) → farm_id (FK) para dados existentes
-- Só se houver profiles populados — atualmente 0 rows, então sem risco

-- ============================================================
-- 4.1.3 Enriquecer pastures
-- ============================================================
ALTER TABLE public.pastures
  ADD COLUMN IF NOT EXISTS retiro_id uuid,  -- FK adicionada depois de criar retiros
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- ============================================================
-- 4.1.4 Enriquecer salt_formulas
-- ============================================================
ALTER TABLE public.salt_formulas
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- ============================================================
-- 4.1.5 Depreciar salt_consumption_records
-- ============================================================
ALTER TABLE public.salt_consumption_records
  RENAME TO salt_consumption_records_legacy;

COMMENT ON TABLE public.salt_consumption_records_legacy IS
  'DEPRECATED: substituído por distributions. Mantido para referência histórica.';
```

### 4.2 Tabelas novas (do App Sal)

```sql
-- ============================================================
-- 4.2.1 Retiros
-- ============================================================
CREATE TABLE public.retiros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id uuid REFERENCES public.farms(id) NOT NULL,
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- FK de pastures para retiros (criada depois)
ALTER TABLE public.pastures
  ADD CONSTRAINT pastures_retiro_id_fkey
  FOREIGN KEY (retiro_id) REFERENCES public.retiros(id);

-- ============================================================
-- 4.2.2 Capatazes por retiro
-- ============================================================
CREATE TABLE public.retiro_capatazes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES public.profiles(id) NOT NULL,
  retiro_id uuid REFERENCES public.retiros(id) NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(profile_id, retiro_id)
);

-- ============================================================
-- 4.2.3 Lotes de animais
-- ============================================================
CREATE TABLE public.lots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id uuid REFERENCES public.farms(id) NOT NULL,
  pasture_id uuid REFERENCES public.pastures(id),
  supplement_id uuid REFERENCES public.salt_formulas(id),
  name text NOT NULL,
  animal_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================================
-- 4.2.4 Reservatórios de sal
-- ============================================================
CREATE TABLE public.reservoirs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pasture_id uuid REFERENCES public.pastures(id) NOT NULL,
  name text NOT NULL,
  capacity_kg double precision DEFAULT 500,
  created_at timestamptz DEFAULT now()
);

-- ============================================================
-- 4.2.5 Distribuições de sal
-- ============================================================
CREATE TABLE public.distributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id uuid REFERENCES public.lots(id),
  reservoir_id uuid REFERENCES public.reservoirs(id),
  amount_delivered_kg double precision NOT NULL,
  delivery_date timestamptz DEFAULT now(),
  delivered_by uuid REFERENCES public.profiles(id),
  -- Checklist de campo
  has_cocho boolean DEFAULT true,
  had_salt boolean DEFAULT false,
  has_reservoir boolean DEFAULT false,
  cocho_quality text CHECK (cocho_quality IN ('good','bad')),
  reservoir_bags_before integer,
  reservoir_bags_added integer,
  cocho_bags_added integer,
  -- Fotos
  cocho_before_photo_url text,
  cocho_after_photo_url text,
  reservoir_before_photo_url text,
  reservoir_after_photo_url text,
  cocho_photo_url text,          -- legado
  reservoir_photo_url text,       -- legado
  -- Geolocalização
  latitude numeric,
  longitude numeric,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================================
-- 4.2.6 Transferências
-- ============================================================
CREATE TABLE public.transferencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id uuid REFERENCES public.farms(id),
  pasture_origem_id uuid REFERENCES public.pastures(id) NOT NULL,
  pasture_origem_nome text,
  retiro_origem_nome text,
  retiro_destino_id uuid REFERENCES public.retiros(id),
  retiro_destino_nome text,
  tipo text NOT NULL CHECK (tipo IN ('total','parcial')),
  quantidade_total integer NOT NULL CHECK (quantidade_total > 0),
  destinos jsonb NOT NULL,
  usuario_id uuid NOT NULL,
  usuario_nome text NOT NULL,
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente','concluida','falha','aguardando_aprovacao',
                      'parcialmente_aprovada','aprovada','rejeitada')),
  erro_mensagem text,
  reverted_at timestamptz,
  created_at timestamptz DEFAULT now(),
  synced_at timestamptz
);

-- ============================================================
-- 4.2.7 Aprovações de transferência
-- ============================================================
CREATE TABLE public.transferencias_aprovacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transferencia_id uuid REFERENCES public.transferencias(id) ON DELETE CASCADE NOT NULL,
  retiro_destino_id uuid REFERENCES public.retiros(id) NOT NULL,
  capataz_id uuid REFERENCES public.profiles(id) NOT NULL,
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente','aprovada','rejeitada')),
  resposta_motivo text,
  respondido_em timestamptz,
  respondido_por uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now()
);

-- ============================================================
-- 4.2.8 Bloqueio de pastos (modo campo offline)
-- ============================================================
CREATE TABLE public.pasture_bloqueios (
  pasture_id uuid PRIMARY KEY REFERENCES public.pastures(id),
  usuario_id uuid NOT NULL,
  usuario_nome text NOT NULL,
  bloqueado_em timestamptz DEFAULT now(),
  expira_em timestamptz NOT NULL
);

-- ============================================================
-- 4.2.9 Notificações
-- ============================================================
CREATE TABLE public.notificacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid REFERENCES public.profiles(id) NOT NULL,
  tipo text NOT NULL CHECK (tipo IN (
    'transferencia_pendente','transferencia_aprovada',
    'transferencia_rejeitada','transferencia_cancelada')),
  titulo text NOT NULL,
  mensagem text NOT NULL,
  metadados jsonb DEFAULT '{}',
  lida boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- ============================================================
-- 4.2.10 Log de sincronização offline
-- ============================================================
CREATE TABLE public.sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id uuid REFERENCES public.farms(id),
  user_id uuid REFERENCES auth.users(id),
  device_id text NOT NULL,
  operation_type text NOT NULL CHECK (operation_type IN ('create','update','delete','batch')),
  table_name text NOT NULL,
  records_synced integer DEFAULT 0,
  success boolean DEFAULT true,
  error_message text,
  duration_ms integer,
  created_at timestamptz DEFAULT now()
);
```

### 4.3 Índices para performance

```sql
CREATE INDEX IF NOT EXISTS idx_farms_user ON farms(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_farm ON profiles(farm_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_pastures_farm ON pastures(farm_id);  -- renomear de user_id?
CREATE INDEX IF NOT EXISTS idx_pastures_retiro ON pastures(retiro_id);
CREATE INDEX IF NOT EXISTS idx_retiros_farm ON retiros(farm_id);
CREATE INDEX IF NOT EXISTS idx_lots_farm ON lots(farm_id);
CREATE INDEX IF NOT EXISTS idx_lots_pasture ON lots(pasture_id);
CREATE INDEX IF NOT EXISTS idx_lots_supplement ON lots(supplement_id);
CREATE INDEX IF NOT EXISTS idx_distributions_lot ON distributions(lot_id);
CREATE INDEX IF NOT EXISTS idx_distributions_date ON distributions(delivery_date);
CREATE INDEX IF NOT EXISTS idx_distributions_delivered_by ON distributions(delivered_by);
CREATE INDEX IF NOT EXISTS idx_transferencias_farm ON transferencias(farm_id);
CREATE INDEX IF NOT EXISTS idx_transferencias_status ON transferencias(status);
CREATE INDEX IF NOT EXISTS idx_transferencias_origem ON transferencias(pasture_origem_id);
CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario ON notificacoes(usuario_id, lida);
CREATE INDEX IF NOT EXISTS idx_retiro_capatazes_profile ON retiro_capatazes(profile_id);
CREATE INDEX IF NOT EXISTS idx_retiro_capatazes_retiro ON retiro_capatazes(retiro_id);
```

---

## 5. Migração de Dados — Tabela por Tabela

### 5.1 Ordem de execução (respeitando FKs)

```
1. auth.users      (unificar usuários — Seção 3)
2. farms           (adicionar 4 fazendas do App Sal)
3. retiros         (13 retiros → FK para farms)
4. profiles        (15 perfis → FK para auth.users + farms)
5. retiro_capatazes (12 vínculos → FK para profiles + retiros)
6. pastures        (434 pastos → FK para retiros)
7. salt_formulas   (8 supplements → adaptados como fórmulas)
8. lots            (79 lotes → FK para pastures + salt_formulas)
9. reservoirs      (0 registros — pular)
10. distributions  (157 entregas → FK para lots + profiles)
11. transferencias (154 transferências → FK para pastures + retiros)
12. transferencias_aprovacoes (28 → FK para transferencias + profiles + retiros)
13. notificacoes   (82 → FK para profiles)
14. pasture_bloqueios (0 registros — pular)
15. sync_logs      (0 registros — pular)
```

### 5.2 Scripts de migração

Cada script usa tabela temporária `_migracao_{tabela}` como de-para.

#### 5.2.1 farms

```sql
-- Adicionar colunas necessárias (já feito no DDL da Seção 4)

-- Tabela de-para para farms
CREATE TEMP TABLE _migracao_farms (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid(),
  nome_original text
);

-- Detectar quais farms do App Sal NÃO existem no Painel (por nome)
INSERT INTO _migracao_farms (id_original, nome_original)
SELECT f.id, f.name
FROM vyqhrmmhimrrmdufnzdn.public.farms f  -- via dblink ou export
WHERE NOT EXISTS (
  SELECT 1 FROM public.farms pf WHERE lower(pf.nome) = lower(f.name)
);

-- Para farms que JÁ existem (mesmo nome), fazer UPDATE (enriquecer com campos do App Sal)
UPDATE public.farms pf
SET
  bag_weight_kg = COALESCE(pf.bag_weight_kg, f.bag_weight_kg),
  vehicle_capacity_kg = COALESCE(pf.vehicle_capacity_kg, f.vehicle_capacity_kg),
  updated_at = now()
FROM vyqhrmmhimrrmdufnzdn.public.farms f
WHERE lower(pf.nome) = lower(f.name);

-- Inserir farms novos
INSERT INTO public.farms (id, nome, user_id, bag_weight_kg, vehicle_capacity_kg, created_at)
SELECT
  mf.id_destino,
  f.name,
  mu.id_unificado,     -- owner_id → user_id mapeado
  f.bag_weight_kg,
  f.vehicle_capacity_kg,
  f.created_at
FROM _migracao_farms mf
JOIN vyqhrmmhimrrmdufnzdn.public.farms f ON f.id = mf.id_original
JOIN _migracao_usuarios mu ON mu.id_appsal = f.owner_id;
```

#### 5.2.2 retiros

```sql
-- Tabela de-para
CREATE TEMP TABLE _migracao_retiros (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid()
);

INSERT INTO _migracao_retiros (id_original)
SELECT id FROM vyqhrmmhimrrmdufnzdn.public.retiros;

-- Inserir retiros
INSERT INTO public.retiros (id, farm_id, name, created_at)
SELECT
  mr.id_destino,
  mf.id_destino,        -- farm_id mapeado
  r.name,
  r.created_at
FROM _migracao_retiros mr
JOIN vyqhrmmhimrrmdufnzdn.public.retiros r ON r.id = mr.id_original
JOIN _migracao_farms mf ON mf.id_original = r.farm_id;
```

#### 5.2.3 profiles

```sql
-- Perfis do App Sal são a fonte de RBAC (Painel profiles tem 0 rows)

-- Tabela de-para
CREATE TEMP TABLE _migracao_profiles (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid()
);

INSERT INTO _migracao_profiles (id_original)
SELECT p.id
FROM vyqhrmmhimrrmdufnzdn.public.profiles p
WHERE NOT EXISTS (
  SELECT 1 FROM _migracao_usuarios mu
  WHERE mu.id_appsal = p.id AND mu.id_painel IS NOT NULL
  -- Se usuário já existia no Painel, o profile pode já ter sido criado
);

-- Inserir perfis
INSERT INTO public.profiles (id, farm_id, full_name, role, theme_preference, created_at)
SELECT
  mp.id_destino,
  mf.id_destino,
  p.full_name,
  p.role,
  COALESCE(p.theme_preference, 'light'),
  p.created_at
FROM _migracao_profiles mp
JOIN vyqhrmmhimrrmdufnzdn.public.profiles p ON p.id = mp.id_original
LEFT JOIN _migracao_farms mf ON mf.id_original = p.farm_id;

-- Atualizar profiles de usuários que JÁ existiam no Painel
-- (adicionar role, full_name, etc.)
UPDATE public.profiles pp
SET
  role = p.role,
  full_name = p.full_name,
  theme_preference = COALESCE(p.theme_preference, 'light'),
  farm_id = mf.id_destino
FROM vyqhrmmhimrrmdufnzdn.public.profiles p
JOIN _migracao_usuarios mu ON mu.id_appsal = p.id
JOIN _migracao_farms mf ON mf.id_original = p.farm_id
WHERE pp.id = mu.id_painel;
```

#### 5.2.4 retiro_capatazes

```sql
CREATE TEMP TABLE _migracao_retiro_capatazes (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid()
);

INSERT INTO _migracao_retiro_capatazes (id_original)
SELECT id FROM vyqhrmmhimrrmdufnzdn.public.retiro_capatazes;

INSERT INTO public.retiro_capatazes (id, profile_id, retiro_id, created_at)
SELECT
  mrc.id_destino,
  mp.id_destino,        -- profile_id mapeado
  mr.id_destino,        -- retiro_id mapeado
  rc.created_at
FROM _migracao_retiro_capatazes mrc
JOIN vyqhrmmhimrrmdufnzdn.public.retiro_capatazes rc ON rc.id = mrc.id_original
JOIN _migracao_profiles mp ON mp.id_original = rc.profile_id
JOIN _migracao_retiros mr ON mr.id_original = rc.retiro_id;
```

#### 5.2.5 pastures

```sql
CREATE TEMP TABLE _migracao_pastures (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid()
);

INSERT INTO _migracao_pastures (id_original)
SELECT id FROM vyqhrmmhimrrmdufnzdn.public.pastures;

INSERT INTO public.pastures (
  id, name, retiro_id, geometry, capacity, created_at
  -- Campos agronômicos ficam NULL (Painel preenche depois se quiser)
)
SELECT
  mp2.id_destino,
  p.name,
  mr.id_destino,        -- retiro_id mapeado
  p.geometry,
  p.capacity,
  p.created_at
FROM _migracao_pastures mp2
JOIN vyqhrmmhimrrmdufnzdn.public.pastures p ON p.id = mp2.id_original
JOIN _migracao_retiros mr ON mr.id_original = p.retiro_id;
```

#### 5.2.6 salt_formulas (supplements do App Sal)

```sql
-- 8 supplements viram fórmulas de sal
CREATE TEMP TABLE _migracao_supplements (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid()
);

INSERT INTO _migracao_supplements (id_original)
SELECT id FROM vyqhrmmhimrrmdufnzdn.public.supplements;

INSERT INTO public.salt_formulas (
  id, farm_id, user_id, name,
  animal_category,        -- App Sal não tem → NULL
  target_consumption_g,   -- = consumption_g_day
  description,            -- App Sal não tem → NULL
  valid_from_month,       -- App Sal não sazonaliza → NULL
  valid_to_month,         -- NULL
  created_at,
  updated_at
)
SELECT
  ms.id_destino,
  mf.id_destino,
  f.user_id,              -- dono da farm como user_id
  s.name,
  NULL AS animal_category,
  s.consumption_g_day AS target_consumption_g,
  'Migrado do App Sal' AS description,
  NULL AS valid_from_month,
  NULL AS valid_to_month,
  s.created_at,
  s.updated_at
FROM _migracao_supplements ms
JOIN vyqhrmmhimrrmdufnzdn.public.supplements s ON s.id = ms.id_original
JOIN _migracao_farms mf ON mf.id_original = s.farm_id
JOIN public.farms f ON f.id = mf.id_destino;
```

#### 5.2.7 lots

```sql
CREATE TEMP TABLE _migracao_lots (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid()
);

INSERT INTO _migracao_lots (id_original)
SELECT id FROM vyqhrmmhimrrmdufnzdn.public.lots;

INSERT INTO public.lots (
  id, farm_id, pasture_id, supplement_id,
  name, animal_count, created_at
)
SELECT
  ml.id_destino,
  mf.id_destino,
  mp.id_destino,          -- pasture_id mapeado
  ms.id_destino,          -- supplement_id → salt_formulas id
  l.name,
  l.animal_count,
  l.created_at
FROM _migracao_lots ml
JOIN vyqhrmmhimrrmdufnzdn.public.lots l ON l.id = ml.id_original
JOIN _migracao_farms mf ON mf.id_original = l.farm_id
LEFT JOIN _migracao_pastures mp ON mp.id_original = l.pasture_id
LEFT JOIN _migracao_supplements ms ON ms.id_original = l.supplement_id;
```

#### 5.2.8 distributions

```sql
CREATE TEMP TABLE _migracao_distributions (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid()
);

INSERT INTO _migracao_distributions (id_original)
SELECT id FROM vyqhrmmhimrrmdufnzdn.public.distributions;

INSERT INTO public.distributions (
  id, lot_id, reservoir_id,
  amount_delivered_kg, delivery_date, delivered_by,
  has_cocho, had_salt, has_reservoir, cocho_quality,
  reservoir_bags_before, reservoir_bags_added, cocho_bags_added,
  cocho_before_photo_url, cocho_after_photo_url,
  reservoir_before_photo_url, reservoir_after_photo_url,
  cocho_photo_url, reservoir_photo_url,
  latitude, longitude,
  created_at, updated_at
)
SELECT
  md.id_destino,
  ml.id_destino,          -- lot_id mapeado
  d.reservoir_id,         -- reservoirs vazio → mantém NULL
  d.amount_delivered_kg,
  d.delivery_date,
  mp.id_destino,          -- delivered_by mapeado para novo profile
  d.has_cocho,
  d.had_salt,
  d.has_reservoir,
  d.cocho_quality,
  d.reservoir_bags_before,
  d.reservoir_bags_added,
  d.cocho_bags_added,
  d.cocho_before_photo_url,
  d.cocho_after_photo_url,
  d.reservoir_before_photo_url,
  d.reservoir_after_photo_url,
  d.cocho_photo_url,
  d.reservoir_photo_url,
  d.latitude,
  d.longitude,
  d.created_at,
  d.updated_at
FROM _migracao_distributions md
JOIN vyqhrmmhimrrmdufnzdn.public.distributions d ON d.id = md.id_original
LEFT JOIN _migracao_lots ml ON ml.id_original = d.lot_id
LEFT JOIN _migracao_profiles mp ON mp.id_original = d.delivered_by;
```

#### 5.2.9 transferencias

```sql
CREATE TEMP TABLE _migracao_transferencias (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid()
);

INSERT INTO _migracao_transferencias (id_original)
SELECT id FROM vyqhrmmhimrrmdufnzdn.public.transferencias;

INSERT INTO public.transferencias (
  id, farm_id,
  pasture_origem_id, pasture_origem_nome,
  retiro_origem_nome, retiro_destino_id, retiro_destino_nome,
  tipo, quantidade_total, destinos,
  usuario_id, usuario_nome,
  status, erro_mensagem, reverted_at,
  created_at, synced_at
)
SELECT
  mt.id_destino,
  mf.id_destino,
  mpo.id_destino,         -- pasture_origem_id mapeado
  t.pasture_origem_nome,
  t.retiro_origem_nome,
  mrd.id_destino,         -- retiro_destino_id mapeado
  t.retiro_destino_nome,
  t.tipo,
  t.quantidade_total,
  t.destinos,             -- jsonb mantido como está
  mu.id_unificado,        -- usuario_id mapeado
  t.usuario_nome,
  t.status,
  t.erro_mensagem,
  t.reverted_at,
  t.created_at,
  t.synced_at
FROM _migracao_transferencias mt
JOIN vyqhrmmhimrrmdufnzdn.public.transferencias t ON t.id = mt.id_original
LEFT JOIN _migracao_farms mf ON mf.id_original = t.farm_id
LEFT JOIN _migracao_pastures mpo ON mpo.id_original = t.pasture_origem_id
LEFT JOIN _migracao_retiros mrd ON mrd.id_original = t.retiro_destino_id
LEFT JOIN _migracao_usuarios mu ON mu.id_appsal = t.usuario_id;
```

#### 5.2.10 transferencias_aprovacoes

```sql
CREATE TEMP TABLE _migracao_aprovacoes (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid()
);

INSERT INTO _migracao_aprovacoes (id_original)
SELECT id FROM vyqhrmmhimrrmdufnzdn.public.transferencias_aprovacoes;

INSERT INTO public.transferencias_aprovacoes (
  id, transferencia_id,
  retiro_destino_id, capataz_id,
  status, resposta_motivo,
  respondido_em, respondido_por,
  created_at
)
SELECT
  ma.id_destino,
  mt.id_destino,          -- transferencia_id mapeado
  mr.id_destino,          -- retiro_destino_id mapeado
  mpc.id_destino,         -- capataz_id → profile mapeado
  ta.status,
  ta.resposta_motivo,
  ta.respondido_em,
  mpr.id_destino,         -- respondido_por → profile mapeado
  ta.created_at
FROM _migracao_aprovacoes ma
JOIN vyqhrmmhimrrmdufnzdn.public.transferencias_aprovacoes ta ON ta.id = ma.id_original
LEFT JOIN _migracao_transferencias mt ON mt.id_original = ta.transferencia_id
LEFT JOIN _migracao_retiros mr ON mr.id_original = ta.retiro_destino_id
LEFT JOIN _migracao_profiles mpc ON mpc.id_original = ta.capataz_id
LEFT JOIN _migracao_profiles mpr ON mpr.id_original = ta.respondido_por;
```

#### 5.2.11 notificacoes

```sql
CREATE TEMP TABLE _migracao_notificacoes (
  id_original uuid PRIMARY KEY,
  id_destino uuid DEFAULT gen_random_uuid()
);

INSERT INTO _migracao_notificacoes (id_original)
SELECT id FROM vyqhrmmhimrrmdufnzdn.public.notificacoes;

INSERT INTO public.notificacoes (
  id, usuario_id, tipo, titulo, mensagem,
  metadados, lida, created_at
)
SELECT
  mn.id_destino,
  mp.id_destino,          -- usuario_id → profile mapeado
  n.tipo,
  n.titulo,
  n.mensagem,
  n.metadados,
  n.lida,
  n.created_at
FROM _migracao_notificacoes mn
JOIN vyqhrmmhimrrmdufnzdn.public.notificacoes n ON n.id = mn.id_original
LEFT JOIN _migracao_profiles mp ON mp.id_original = n.usuario_id;
```

---

## 6. Sistema RBAC Unificado

### 6.1 Funções (roles)

| Role | Acesso Painel | Acesso App Sal | Descrição |
|---|---|---|---|
| `admin` | Tudo | Tudo | Dono/gerente geral |
| `controller` | View all + finanças | Aprova transferências | Controlador financeiro |
| `foreman` | View sua fazenda | Gerencia retiros, aprova transferências | Capataz |
| `cowboy` | View limitado | Registra entregas, checklist, transferências | Peão de campo |
| `supplementer` | — | Registra distribuição de sal | Suplementador |
| `viewer` | Somente leitura | — | Investidor/consultor |

### 6.2 Mapeamento App Sal → Novo RBAC

As roles do App Sal são compatíveis — o enum já existe no Painel com a adição de `viewer`:

```
App Sal role          → Novo profile.role
admin                 → admin
controller            → controller
foreman               → foreman
cowboy                → cowboy
supplementer          → supplementer
—                     → viewer (novo, para quem só acessa Painel)
```

### 6.3 Como o RBAC funciona nas queries

```typescript
// Exemplo: capataz só vê dados do seu retiro
const { data } = await supabase
  .from('pastures')
  .select('*')
  .eq('retiro_id', userRetiroId);  // Vem do retiro_capatazes

// Exemplo: admin vê tudo da fazenda
const { data } = await supabase
  .from('pastures')
  .select('*')
  .eq('farm_id', userFarmId);

// A lógica é:
// - Se role = admin: filtra por farm_id
// - Se role = foreman: filtra por retiro_id (do retiro_capatazes)
// - Se role = cowboy: filtra por seus próprios registros (delivered_by = user.id)
```

---

## 7. Políticas RLS

### 7.1 Para TODAS as tabelas novas e existentes

```sql
-- ============================================================
-- Template de política RLS para tabelas com farm_id
-- ============================================================

-- Exemplo: distributions
ALTER TABLE public.distributions ENABLE ROW LEVEL SECURITY;

-- SELECT: admin vê tudo da farm, outros veem seus próprios
CREATE POLICY distributions_select ON public.distributions
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND (
      role = 'admin'
      OR (role IN ('foreman','cowboy','supplementer','controller','viewer')
          AND farm_id = distributions.lot_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM public.lots
            WHERE lots.id = distributions.lot_id
            AND lots.farm_id = profiles.farm_id
          ))
    )
  )
);

-- INSERT: só admin, foreman, cowboy, supplementer
CREATE POLICY distributions_insert ON public.distributions
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND role IN ('admin','foreman','cowboy','supplementer')
  )
);

-- UPDATE: só admin e o próprio autor
CREATE POLICY distributions_update ON public.distributions
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND (role = 'admin' OR delivered_by = auth.uid())
  )
);

-- DELETE: só admin
CREATE POLICY distributions_delete ON public.distributions
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);
```

### 7.2 Lista completa de tabelas que precisam RLS

| Tabela | RLS atual | Ação |
|---|---|---|
| `farms` | ✅ Habilitado | Revisar políticas |
| `profiles` | ✅ Habilitado | Atualizar para RBAC |
| `pastures` | ✅ Habilitado | Adicionar filtro por retiro |
| `pasture_data` | ✅ Habilitado | Revisar |
| `confinement_data` | ✅ Habilitado | Revisar |
| `replacement_data` | ✅ Habilitado | Revisar |
| `financial_accounts` | ✅ Habilitado | Manter (financeiro) |
| `financial_entries` | ✅ Habilitado | Manter |
| `salt_formulas` | ✅ Habilitado | Adicionar farm_id nas políticas |
| `salt_formula_ingredients` | ✅ Habilitado | Revisar |
| `goals` | ✅ Habilitado | Revisar |
| `farm_goals` | ✅ Habilitado | Revisar |
| `closing_scale` | ✅ Habilitado | Revisar |
| `action_plans` | ✅ Habilitado | Revisar |
| `team_members` | ✅ Habilitado | Revisar |
| `rainfall_entries` | ✅ Habilitado | Revisar |
| `whatsapp_messages` | ❌ DESABILITADO | **CORRIGIR URGENTE** |
| `whatsapp_numbers` | ❌ DESABILITADO | **CORRIGIR URGENTE** |
| `retiros` | NOVA | Criar políticas |
| `retiro_capatazes` | NOVA | Criar políticas |
| `lots` | NOVA | Criar políticas |
| `reservoirs` | NOVA | Criar políticas |
| `distributions` | NOVA | Criar políticas |
| `transferencias` | NOVA | Criar políticas |
| `transferencias_aprovacoes` | NOVA | Criar políticas |
| `pasture_bloqueios` | NOVA | Criar políticas |
| `notificacoes` | NOVA | Criar políticas |
| `sync_logs` | NOVA | Criar políticas |

---

## 8. Adaptações no Código dos Apps

### 8.1 App Sal — Mudanças Necessárias

#### 8.1.1 .env (2 linhas)

```env
# Antes
VITE_SUPABASE_URL=https://vyqhrmmhimrrmdufnzdn.supabase.co
VITE_SUPABASE_ANON_KEY=eyJh...

# Depois
VITE_SUPABASE_URL=https://miscreleiftjmzkmtyyh.supabase.co
VITE_SUPABASE_ANON_KEY=<nova chave anon do Painel>
```

#### 8.1.2 Tipos (`src/types/index.ts`)

```typescript
// Mudanças principais:
// 1. Farm ganha bag_weight_kg e vehicle_capacity_kg
export interface Farm {
  id: string;
  name: string;           // era "name", padronizar
  owner_id: string;       // FK auth.users → manter compat com código existente
  bag_weight_kg: number;
  vehicle_capacity_kg: number;
  created_at: string;
}

// 2. Profile ganha email e whatsapp
export interface Profile {
  id: string;
  farm_id: string | null;
  role: 'admin' | 'controller' | 'foreman' | 'cowboy' | 'supplementer' | 'viewer';
  full_name: string;
  email?: string;         // NOVO
  whatsapp_number?: string; // NOVO
  theme_preference?: 'light' | 'dark' | 'auto';
  created_at: string;
}

// 3. Supplement → aponta para salt_formulas
export interface Supplement {
  id: string;
  farm_id: string;
  name: string;
  consumption_g_day: number;    // = target_consumption_g
  animal_category?: string;     // NOVO
  description?: string;         // NOVO
  valid_from_month?: number;    // NOVO
  valid_to_month?: number;      // NOVO
  created_at?: string;
  updated_at?: string;          // NOVO
}

// 4. DistributionLog → distributions (manter nome do tipo para compat)
export interface DistributionLog {
  id: string;
  lot_id: string;
  reservoir_id?: string | null;
  amount_delivered_kg: number;
  delivery_date: string;
  delivered_by: string;
  // ... resto igual
}
```

#### 8.1.3 Serviços — queries

```typescript
// pastoService.ts
// Antes:
.from('pastures')
// Depois:
.from('pastures')  // mesmo nome, sem mudança!

// transferService.ts
// Antes:
.from('transferencias')
// Depois:
.from('transferencias')  // mesmo nome!

// O que muda:
// - supplements → precisa consultar salt_formulas também
// - lots.supplement_id → FK para salt_formulas (antes era supplements)

// Exemplo de adaptação em query de lote:
const { data } = await supabase
  .from('lots')
  .select('*, salt_formulas:supplement_id(*)')  // FK renomeada
  // Antes era: .select('*, supplements:supplement_id(*)')
```

#### 8.1.4 Arquivos a modificar no App Sal

| Arquivo | Mudança |
|---|---|
| `.env` | 2 linhas |
| `src/types/index.ts` | Adicionar campos novos (~10 linhas) |
| `src/lib/supabase.ts` | Nenhuma (já lê de env) |
| `src/services/pastoService.ts` | Nenhuma (tabela mesmo nome) |
| `src/services/transferService.ts` | Nenhuma |
| `src/services/syncService.ts` | Nenhuma |
| `src/pages/Supplements.tsx` | FK supplement_id → salt_formulas |
| `src/pages/Dashboard.tsx` | Ajustar queries de lote |
| `src/pages/TransferPage.tsx` | Nenhuma |
| `src/pages/DistributionHistory.tsx` | Nenhuma |
| `src/pages/Pastures.tsx` | Nenhuma |

**Estimativa de esforço: 1-2 dias**

### 8.2 Painel — Mudanças Necessárias

#### 8.2.1 Tipos (`src/integrations/supabase/types.ts`)

```bash
# Regenerar types do Supabase com o novo schema
npx supabase gen types typescript --project-ref miscreleiftjmzkmtyyh \
  > src/integrations/supabase/types.ts
```

#### 8.2.2 Novas páginas/dashboards

| Página | Descrição |
|---|---|
| `src/pages/Operacional.tsx` | NOVA — dashboard com dados do App Sal (distribuições, lotes, transferências) |
| `src/pages/DistribuicaoSal.tsx` | NOVA — relatório de consumo de sal (usa `distributions`) |

#### 8.2.3 Remover inputs de dados (virar read-only)

| Página | Ação |
|---|---|
| `DataEntry.tsx` | Remover formulários de pastagem/confinamento |
| `Suplementacao.tsx` | Remover formulários, manter relatório |
| `Mapeamento.tsx` | Remover formulário de cadastro de pasto |

**Estimativa de esforço: 2-3 dias**

---

## 9. Cronograma

| # | Etapa | Dias | Detalhe |
|---|---|---|---|
| 1 | Backup dos 2 bancos | 0.5 | pg_dump completo de ambos |
| 2 | Schema DDL no Painel | 1 | Colunas novas + tabelas novas + índices |
| 3 | Export/import auth.users | 1 | Script de merge, import no Painel |
| 4 | Scripts de migração | 3 | 11 tabelas com de-para |
| 5 | Executar migração (dry-run) | 1 | Rodar scripts, validar contagens |
| 6 | Corrigir RLS (whatsapp) | 0.5 | Habilitar RLS nas 2 tabelas expostas |
| 7 | Políticas RLS unificadas | 2 | Templates para todas as tabelas |
| 8 | Adaptar App Sal | 2 | .env + tipos + queries |
| 9 | Adaptar Painel | 3 | Regenerar types + dashboards + remover inputs |
| 10 | Testes integrados | 2 | Fluxo completo nos 2 apps |
| 11 | Deploy + switch | 1 | Deploy dos apps, trocar .env |
| **Total** | | **17 dias** | |

---

## 10. Plano de Rollback

### Situação: migração concluída, app quebrado

```bash
# Rollback App Sal (30 segundos):
# No .env do App Sal, voltar para:
VITE_SUPABASE_URL=https://vyqhrmmhimrrmdufnzdn.supabase.co
VITE_SUPABASE_ANON_KEY=<chave original>

# Rollback Painel (se necessário):
# No .env do Painel, verificar se ainda aponta para:
VITE_SUPABASE_URL=https://miscreleiftjmzkmtyyh.supabase.co
```

### Situação: migração de dados corrompida

```bash
# Restaurar backup do Painel (projeto miscreleiftjmzkmtyyh)
# Ir no Dashboard → Database → Backups → Restore
# Ou via psql com o dump feito no passo 1
```

### Situação: perda de acesso ao App Sal original

```bash
# Projeto vyqhrmmhimrrmdufnzdn NÃO é alterado em nenhum momento
# Continua disponível e funcional
```

---

## 11. Validação

### 11.1 Script de validação pós-migração

```sql
-- Contagem de registros por tabela
SELECT 'farms' AS tabela, COUNT(*) AS registros FROM farms
UNION ALL SELECT 'retiros', COUNT(*) FROM retiros
UNION ALL SELECT 'profiles', COUNT(*) FROM profiles
UNION ALL SELECT 'retiro_capatazes', COUNT(*) FROM retiro_capatazes
UNION ALL SELECT 'pastures', COUNT(*) FROM pastures
UNION ALL SELECT 'salt_formulas', COUNT(*) FROM salt_formulas
UNION ALL SELECT 'lots', COUNT(*) FROM lots
UNION ALL SELECT 'distributions', COUNT(*) FROM distributions
UNION ALL SELECT 'transferencias', COUNT(*) FROM transferencias
UNION ALL SELECT 'transferencias_aprovacoes', COUNT(*) FROM transferencias_aprovacoes
UNION ALL SELECT 'notificacoes', COUNT(*) FROM notificacoes
UNION ALL SELECT 'financial_accounts', COUNT(*) FROM financial_accounts
UNION ALL SELECT 'financial_entries', COUNT(*) FROM financial_entries
UNION ALL SELECT 'pasture_data', COUNT(*) FROM pasture_data
ORDER BY tabela;

-- Integridade referencial
SELECT 'lots sem pasture' AS problema, COUNT(*) FROM lots WHERE pasture_id IS NOT NULL AND pasture_id NOT IN (SELECT id FROM pastures)
UNION ALL SELECT 'lots sem supplement', COUNT(*) FROM lots WHERE supplement_id IS NOT NULL AND supplement_id NOT IN (SELECT id FROM salt_formulas)
UNION ALL SELECT 'distributions sem lot', COUNT(*) FROM distributions WHERE lot_id NOT IN (SELECT id FROM lots)
UNION ALL SELECT 'distributions sem profile', COUNT(*) FROM distributions WHERE delivered_by NOT IN (SELECT id FROM profiles)
UNION ALL SELECT 'transferencias sem pasture_origem', COUNT(*) FROM transferencias WHERE pasture_origem_id NOT IN (SELECT id FROM pastures)
UNION ALL SELECT 'transferencias sem retiro_destino', COUNT(*) FROM transferencias WHERE retiro_destino_id IS NOT NULL AND retiro_destino_id NOT IN (SELECT id FROM retiros)
UNION ALL SELECT 'aprovacoes sem transferencia', COUNT(*) FROM transferencias_aprovacoes WHERE transferencia_id NOT IN (SELECT id FROM transferencias)
UNION ALL SELECT 'aprovacoes sem capataz', COUNT(*) FROM transferencias_aprovacoes WHERE capataz_id NOT IN (SELECT id FROM profiles)
UNION ALL SELECT 'retiro_capatazes sem profile', COUNT(*) FROM retiro_capatazes WHERE profile_id NOT IN (SELECT id FROM profiles)
UNION ALL SELECT 'retiro_capatazes sem retiro', COUNT(*) FROM retiro_capatazes WHERE retiro_id NOT IN (SELECT id FROM retiros)
UNION ALL SELECT 'notificacoes sem usuario', COUNT(*) FROM notificacoes WHERE usuario_id NOT IN (SELECT id FROM profiles)
UNION ALL SELECT 'pastures sem retiro', COUNT(*) FROM pastures WHERE retiro_id IS NOT NULL AND retiro_id NOT IN (SELECT id FROM retiros);

-- RLS check
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND rowsecurity = false
  AND tablename NOT LIKE '_migracao%';
```

### 11.2 Testes manuais pós-switch

| Teste | App | Resultado esperado |
|---|---|---|
| Login com usuário do Painel | Ambos | Funciona |
| Login com usuário do App Sal | Ambos | Funciona (novo auth) |
| Listar pastos | App Sal | 434+ pastos visíveis |
| Criar distribuição | App Sal | Salva e aparece no histórico |
| Criar transferência | App Sal | Cria e notifica capataz |
| Aprovar transferência | App Sal | Capataz aprova/rejeita |
| Dashboard financeiro | Painel | 2.481 lançamentos intactos |
| Relatório de pastagem | Painel | 165 registros intactos |
| Ver notificações | App Sal | 82 notificações preservadas |
| Modo offline | App Sal | Funciona (IndexedDB → sync_logs) |
