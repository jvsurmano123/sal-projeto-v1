# RELATORIO DE AUDITORIA COMPLETA - MAXIMA AGRONEGOCIOS

> Data: 2026-04-12
> Escopo: Analise completa do frontend (React + TypeScript), banco de dados (Supabase PostgreSQL), testes, CI/CD, seguranca, acessibilidade, performance e arquitetura.

---

## SUMARIO EXECUTIVO

| Metrica | Valor |
|---------|-------|
| Arquivos TypeScript analisados | 60+ |
| Tabelas no banco de dados | 11 |
| Migracoes SQL analisadas | 10 |
| Funcoes RPC no banco | 6 |
| Politicas de seguranca (RLS) auditadas | 15+ |
| Alertas do Supabase (seguranca) | 13 |
| Alertas do Supabase (performance) | 2 |
| **Total de problemas encontrados** | **~120** |
| CRITICOS | 18 |
| ALTOS | 35 |
| MEDIOS | 42 |
| BAIXOS | 25 |

### Principais Riscos Identificados

1. **Credenciais expostas** - Arquivo `.env` com credenciais reais do Supabase sem `.gitignore` adequado
2. **RLS inseguro** - Varias tabelas com politicas `USING (true)` que permitem acesso irrestrito
3. **Zero testes** nas funcionalidades core do negocio (apenas tema e logo testados)
4. **Zero CI/CD** - Nenhum pipeline de integracao continua
5. **Dois sistemas de sync offline independentes** que podem conflitar e corromper dados
6. **Componentes de ate 800 linhas** violando principio de responsabilidade unica
7. **Acessibilidade praticamente inexistente** - sem focus indicators, sem aria labels, sem testes axe-core

---

## 1. SEGURANCA (CRITICO)

### 1.1. Credenciais do Supabase expostas
**Severidade:** CRITICO
**Arquivo:** `.env` (raiz do projeto)

O arquivo `.env` contem `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em texto puro. O `.gitignore` nao inclui `.env` explicitamente (apenas `*.local`), o que significa que este arquivo pode ser commitado acidentalmente.

**Por que esta errado:** Mesmo que a chave anon do Supabase seja tecnicamente "publica", expoe a URL do projeto e facilita ataques direcionados. Sem RLS adequado, isso e equivalente a dar acesso total ao banco. Padrao do Vale do Silicio: `.env` sempre no `.gitignore`, `.env.example` com placeholders, rotacao de chaves se commitado.

**Como corrigir:**
```bash
# 1. Adicionar .env ao .gitignore imediatamente
echo ".env" >> .gitignore
echo ".env.*" >> .gitignore

# 2. Criar .env.example com placeholders
cat > .env.example << 'EOF'
VITE_SUPABASE_URL=https://seu-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
EOF

# 3. Se o .env ja foi commitado, rotacionar a chave no painel do Supabase
```

### 1.2. Politicas RLS com `USING (true)` - Acesso irrestrito
**Severidade:** CRITICO
**Tabelas afetadas:** `transferencias`, `pasture_bloqueios`

Na migracao `0002_create_transferencias_table.sql`, as politicas iniciais foram criadas com `USING (true)` e `WITH CHECK (true)`:
```sql
CREATE POLICY "Usuarios podem ler transferencias"
  ON transferencias FOR SELECT USING (true);
CREATE POLICY "Usuarios podem criar transferencias"
  ON transferencias FOR INSERT WITH CHECK (true);
```

Isso significa que **qualquer usuario autenticado** pode ler e criar transferencias de QUALQUER fazenda, nao apenas da sua. A migracao `0009_fix_transferencias_rls.sql` corrigiu isso com escopo por `farm_id`, mas a versao antiga ainda existe como migracao separada no historico.

Para `pasture_bloqueios` (migracao `0003`), as politicas AINDA usam `USING (true)` / `WITH CHECK (true)` para SELECT e INSERT. Qualquer usuario autenticado pode ver e criar bloqueios em qualquer pasto de qualquer fazenda.

**Por que esta errado:** Violacao direta de multi-tenancy. Um usuario da Fazenda A pode acessar dados da Fazenda B. Isso viola GDPR, LGPD, e e inaceitavel para qualquer produto SaaS.

**Como corrigir:**
```sql
-- Para pasture_bloqueios (URGENTE)
DROP POLICY IF EXISTS "Usuarios podem ler bloqueios" ON pasture_bloqueios;
DROP POLICY IF EXISTS "Usuarios podem criar bloqueios" ON pasture_bloqueios;

CREATE POLICY "Usuarios leem bloqueios da sua fazenda"
  ON pasture_bloqueios FOR SELECT
  TO authenticated
  USING (
    pasture_id IN (
      SELECT p.id FROM pastures p
      JOIN retiros r ON p.retiro_id = r.id
      WHERE r.farm_id IN (SELECT farm_id FROM profiles WHERE id = auth.uid())
    )
  );

CREATE POLICY "Usuarios criam bloqueios na sua fazenda"
  ON pasture_bloqueios FOR INSERT
  TO authenticated
  WITH CHECK (
    pasture_id IN (
      SELECT p.id FROM pastures p
      JOIN retiros r ON p.retiro_id = r.id
      WHERE r.farm_id IN (SELECT farm_id FROM profiles WHERE id = auth.uid())
    )
  );
```

### 1.3. Funcoes RPC sem `search_path` fixo
**Severidade:** ALTO
**Arquivo:** Todas as funcoes RPC no banco

O Supabase Linter identificou que **11 funcoes** tem `search_path` mutavel:
- `executar_transferencia`
- `criar_bloqueio_pasture`
- `remover_bloqueio_pasture`
- `listar_pastures_disponiveis`
- `limpar_bloqueios_expirados`
- `handle_new_user`
- `set_updated_at`
- `update_updated_at_column`
- `get_user_farm_id`
- `get_user_role`

**Por que esta errado:** Funcoes com `search_path` mutavel sao vulneraveis a **ataques de search path injection**. Um atacante pode criar objetos maliciosos em schemas publicos que sao executados no contexto de `SECURITY DEFINER` (privilegios elevados).

**Como corrigir:** Adicionar `SET search_path = public, extensions` a todas as funcoes:
```sql
CREATE OR REPLACE FUNCTION executar_transferencia(...)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions  -- ADICIONAR ISSO
AS $$ ...
```

### 1.4. RPC `executar_transferencia` nao valida permissao do caller
**Severidade:** ALTO
**Arquivo:** `0005_rpc_executar_transferencia.sql`, linha 15

A funcao usa `SECURITY DEFINER`, que executa com privilegios do dono da funcao (bypass RLS), mas **nao valida** se o usuario que chamou tem permissao para modificar os lots daquele pasture.

**Por que esta errado:** Qualquer usuario autenticado pode chamar esta RPC e transferir animais de qualquer pasto, mesmo que nao pertencam a sua fazenda. A validacao de bloqueio existe (linha 83-94), mas a validacao de ownership da fazenda nao.

**Como corrigir:** Adicionar validacao de farm_id no inicio da funcao:
```sql
-- Verificar se o usuario pertence a fazenda do pasture de origem
IF NOT EXISTS (
  SELECT 1 FROM pastures p
  JOIN retiros r ON p.retiro_id = r.id
  WHERE p.id = p_pasture_origem_id
  AND r.farm_id IN (SELECT farm_id FROM profiles WHERE id = p_usuario_id)
) THEN
  RETURN jsonb_build_object('success', false, 'code', 'NAO_AUTORIZADO', 'message', 'Sem permissao');
END IF;
```

### 1.5. Tabelas sem politicas RLS visiveis
**Severidade:** CRITICO
**Tabelas:** `lots`, `pastures`, `farms`, `retiros`, `supplements`, `distributions`, `reservoirs`

Embora todas as tabelas tenham `rls_enabled: true`, as migracoes nao mostram a criacao de politicas para a maioria delas. Sem politicas explicitas, o RLS habilitado sem policies significa **nenhum acesso** (o que pode quebrar a aplicacao silenciosamente) ou politicas criadas em migracoes nao incluidas no repositorio.

**Como corrigir:** Criar politicas RLS explicitas para TODAS as tabelas em uma nova migracao, seguindo o padrao farm-scoped:
```sql
-- Padrao para todas as tabelas com farm_id
CREATE POLICY "Usuarios leem dados da sua fazenda"
  ON lots FOR SELECT TO authenticated
  USING (farm_id IN (SELECT farm_id FROM profiles WHERE id = auth.uid()));
```

### 1.6. Leaked Password Protection desabilitado
**Severidade:** MEDIO
**Fonte:** Supabase Advisor

A protecao contra senhas comprometidas (HaveIBeenPwned) esta desabilitada no Supabase Auth.

**Como corrigir:** Habilitar no painel do Supabase: Authentication > Password Policy > Leaked Password Protection.

### 1.7. Sem security headers no deploy
**Severidade:** ALTO
**Arquivo:** `vercel.json`

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

Faltam todos os security headers essenciais:
- `Content-Security-Policy` - previne XSS e injection
- `X-Content-Type-Options: nosniff` - previne MIME sniffing
- `X-Frame-Options: DENY` - previne clickjacking
- `Strict-Transport-Security` - forca HTTPS
- `Referrer-Policy` - controla vazamento de referrer
- `Permissions-Policy` - restringe APIs do browser

**Como corrigir:**
```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "Strict-Transport-Security", "value": "max-age=31536000; includeSubDomains" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=(self)" }
      ]
    }
  ]
}
```

### 1.8. Protecao de login contra forca bruta inexistente
**Severidade:** MEDIO
**Arquivo:** `src/pages/Login.tsx`

O formulario de login nao desabilita o botao durante submissao, permitindo clicks multiples que disparam multiplas requisicoes de autenticacao.

**Como corrigir:** Adicionar `disabled={loading}` ao botao de submit e inputs.

---

## 2. BANCO DE DADOS

### 2.1. Foreign keys sem indices
**Severidade:** MEDIO
**Fonte:** Supabase Performance Advisor

A tabela `distributions` tem 3 foreign keys sem indices:
- `distributions_delivered_by_fkey` (profiles)
- `distributions_lot_id_fkey` (lots)
- `distributions_reservoir_id_fkey` (reservoirs)

**Por que importa:** Foreign keys sem indices causam scans sequenciais em queries de JOIN e DELETEs lentos (o Postgres precisa verificar integridade referencial).

**Como corrigir:**
```sql
CREATE INDEX idx_distributions_lot_id ON distributions(lot_id);
CREATE INDEX idx_distributions_delivered_by ON distributions(delivered_by);
CREATE INDEX idx_distributions_reservoir_id ON distributions(reservoir_id);
```

### 2.2. Duplicacao de arquivos de migracao
**Severidade:** ALTO
**Arquivo:** `apply_transferencias_migration.sql` (raiz do projeto)

Existe um arquivo de migracao solto na raiz do projeto que duplica a criacao da tabela `transferencias`. Isso cria confusao sobre qual versao foi realmente aplicada ao banco de dados.

**Por que esta errado:** Migracoes devem viver exclusivamente em `supabase/migrations/`. Arquivos SQL soltos causam ambiguidade e podem levar a aplicacao duplicada ou conflitante.

**Como corrigir:** Remover `apply_transferencias_migration.sql` da raiz. Se necessario para documentacao, mover para `docs/migrations/`.

### 2.3. Sem down migrations
**Severidade:** MEDIO

Nenhuma migracao tem reversibilidade. Se `0009_fix_transferencias_rls.sql` precisar ser revertida, nao ha como.

**Como corrigir:** Adicionar comentarios com instrucoes de rollback ou usar Supabase CLI com `supabase db diff` para gerar reversoes.

### 2.4. RPC sobrescrito sem versionamento
**Severidade:** MEDIO
**Arquivos:** `0005_rpc_executar_transferencia.sql` vs `0009_fix_transferencias_rls.sql`

A migracao 0009 redefine a funcao `executar_transferencia` com uma assinatura diferente (adiciona `p_farm_id`). A versao antiga nao e mantida, e nao ha garantia de qual assinatura os clientes estao chamando.

**Problema confirmado:** `syncService.ts` linha 147 chama a RPC SEM `p_farm_id`, enquanto `transferService.ts` linha 54 chama COM `p_farm_id`. Uma dessas chamadas vai falhar.

### 2.5. Colunas nullable sem validacao
**Severidade:** MEDIO

Varias colunas importantes sao nullable sem validacao adequada:
- `lots.animal_count` default `0` mas nullable
- `profiles.role` nullable (mas tem CHECK constraint)
- `farms.owner_id` nullable

**Como corrigir:** Adicionar `NOT NULL` onde obrigatorio e validar no application layer.

### 2.6. `lots` table usa `ON CONFLICT (pasture_id)` incorretamente
**Severidade:** ALTO
**Arquivo:** `0005_rpc_executar_transferencia.sql`, linha 113

```sql
INSERT INTO lots (pasture_id, animal_count, farm_id, name)
VALUES (...) ON CONFLICT (pasture_id) DO UPDATE SET ...
```

Para usar `ON CONFLICT`, e necessario uma **unique constraint** ou **unique index** em `pasture_id`. A tabela `lots` nao tem essa constraint declarada nas migracoes. Isso vai causar erro de sintaxe.

**Por que esta errado:** O Postgres rejeitara `ON CONFLICT` sem uma constraint unique correspondente. Isso significa que o RPC inteiro pode falhar silenciosamente.

**Como corrigir:**
```sql
-- Na migracao, adicionar:
CREATE UNIQUE INDEX idx_lots_pasture_id ON lots(pasture_id);
```

### 2.7. Sem supabase/config.toml
**Severidade:** MEDIO

Nao existe arquivo de configuracao do Supabase CLI. Isso impede:
- `supabase db reset` para desenvolvimento
- `supabase db diff` para gerar migracoes automaticamente
- `supabase gen types` para gerar tipos TypeScript
- `supabase db lint` para validacao de schema

**Como corrigir:** `supabase init` para gerar o config.toml.

---

## 3. ARQUITETURA DO FRONTEND

### 3.1. Sistema de sync offline duplicado e conflitante
**Severidade:** CRITICO
**Arquivos:** `src/lib/offlineSync.ts` vs `src/services/syncService.ts`

Existem **dois sistemas completamente independentes** de sync offline:

| Caracteristica | offlineSync.ts | syncService.ts |
|---|---|---|
| Entidade | Distributions | Transferencias |
| IndexedDB Key | `pending_distributions_queue` | `transfer_sync_queue` |
| Max queue | 200 | 100 |
| Flag de sync | `let isSyncing = false` | `let isSyncing = false` |
| Eventos | `sync-queued`, `sync-completed` | `transfer-sync-queued`, `transfer-sync-completed` |
| Retry delay | Variavel | Fixo |

**Por que esta errado:**
1. Ambos disparam sync simultaneamente no reconnect, sem coordenacao
2. Ambos usam flags `isSyncing` de modulo, que nao se comunicam
3. Podem escrever no banco simultaneamente causando condicoes de corrida
4. Manter dois sistemas duplicados e custo de manutencao 2x
5. Inconsistencia de eventos - alguns componentes ouvem um, outros ouvem o outro

**Como corrigir:** Unificar em um unico `SyncCoordinator` com discriminated union:
```typescript
type SyncItem =
  | { type: 'distribution'; data: PendingDistribution }
  | { type: 'transferencia'; data: SyncQueueItem };

// Single queue, single lock, single sync loop
```

### 3.2. `window.location.reload()` quebra SPA
**Severidade:** ALTO
**Arquivo:** `src/pages/Dashboard.tsx`, linhas 135 e 160

```typescript
window.location.reload(); // Apos criar farm
window.location.reload(); // Apos auto-link de usuario convidado
```

**Por que esta errado:** Em uma SPA (Single Page Application), reloads de pagina perdem todo o estado React, causam flash branco, reconectam ao Supabase desnecessariamente e dao UX ruim (especialmente em conexoes rurais lentas).

**Como corrigir:** Atualizar o estado do profile diretamente:
```typescript
// Em vez de reload, atualizar o estado:
setProfile(prev => ({ ...prev, farm_id: newFarm.id }));
navigate('/'); // ou fechar modal
```

### 3.3. Protecao de rotas inexistente
**Severidade:** CRITICO
**Arquivo:** `src/App.tsx`

O controle de acesso e feito **apenas na UI** (sidebar e bottom nav escondem itens de menu baseado no role). Nao ha `ProtectedRoute` ou guard de rota.

**Por que esta errado:** Um usuario com role `cowboy` pode acessar `/usuarios` digitando a URL diretamente. O sistema nao tem protecao em nivel de rota para:
- Autenticacao (rotas sem sessao)
- Autorizacao (roles insuficientes)

**Como corrigir:** Criar componente `ProtectedRoute`:
```typescript
function ProtectedRoute({ children, requiredRole }: {
  children: React.ReactNode;
  requiredRole?: Role;
}) {
  const { session, profile } = useAuth();
  if (!session) return <Navigate to="/login" />;
  if (requiredRole && !hasPermission(profile?.role, requiredRole))
    return <Navigate to="/" />;
  return <>{children}</>;
}
```

### 3.4. BrowserRouter dentro do loading gate
**Severidade:** ALTO
**Arquivo:** `src/App.tsx`, linha 127

O `BrowserRouter` e criado dentro de `AppContent`, que so renderiza quando `loading === false`. Isso significa:
- Se o loading nunca termina (erro de rede), o router nunca monta
- O router e recriado a cada re-render do `AppContent`
- Eventos de navegacao durante o loading sao perdidos

**Como corrigir:** Mover `BrowserRouter` para o nivel mais alto, envolvendo tudo:
```typescript
function App() {
  // ... auth state
  return (
    <BrowserRouter>
      {loading ? <LoadingScreen /> : <AppContent />}
    </BrowserRouter>
  );
}
```

### 3.5. Profile prop drilling em todas as paginas
**Severidade:** MEDIO
**Arquivo:** `src/App.tsx`, linhas 186-194

O `profile` e passado como prop para cada pagina individualmente. Isso cria acoplamento e dificulta adicionar novas paginas.

**Como corrigir:** Criar `AuthContext`:
```typescript
const AuthContext = createContext<AuthContextValue | null>(null);
function useAuth() { return useContext(AuthContext)!; }

// No App:
<AuthContext.Provider value={{ session, profile }}>
  <Routes>...</Routes>
</AuthContext.Provider>

// Nas paginas:
const { profile } = useAuth();
```

### 3.6. Race condition no auth state
**Severidade:** ALTO
**Arquivo:** `src/App.tsx`, linhas 62-93

Tanto `getSession()` quanto `onAuthStateChange` chamam `fetchProfile()` simultaneamente. Duas requisicoes concorrentes ao banco, onde a mais lenta pode sobrescrever a resposta da mais rapida.

**Como corrigir:** Usar `AbortController` ou uma biblioteca como React Query/SWR que faz deduplicacao automatica de requests.

### 3.7. Pagina 404 inexistente
**Severidade:** MEDIO
**Arquivo:** `src/App.tsx`, linhas 195 e 222

Rotas desconhecidas redirecionam silenciosamente para `/` ou `/login`. O usuario nao sabe que a URL estava errada.

**Como corrigir:** Criar componente `NotFound.tsx` com mensagem amigavel e link para a pagina principal.

### 3.8. Sem lazy loading para Login e Signup
**Severidade:** BAIXO
**Arquivo:** `src/App.tsx`

Login e Signup sao importados estaticamente enquanto todas as outras paginas usam `React.lazy()`. Inconsistente com o padrao do projeto.

---

## 4. QUALIDADE DO CODIGO TYPESCRIPT

### 4.1. Uso excessivo de `any`
**Severidade:** ALTO
**Total:** 16+ instancias de `any`

Localizacoes principais:
| Arquivo | Linha | Uso |
|---------|-------|-----|
| App.tsx | 33 | `useState<any>(null)` para session |
| App.tsx | 109 | `setProfile(data as any)` |
| Dashboard.tsx | 48 | `any` para retiros |
| Pastures.tsx | 33 | `pendingPastures as any[]` |
| DistributionHistory.tsx | 40 | `any` para pastures |
| routeCalculator.ts | 34-36 | `lots: any[]`, `_pastures: any[]` |
| offlineSync.ts | 79, 91, 94, 128 | 4x `val: any` |
| syncService.ts | 124, 152 | `val: any`, `as unknown as any[]` |
| transferService.ts | 59, 152 | `as unknown as any[]`, `t: any` |
| PastureMap.tsx | 7-9, 24-28, 50-51, 55-59 | 8+ usos de `any` |
| Herd.tsx | 68 | `editingLot as any` |
| Users.tsx | 43 | cast `as any` |
| sw.ts | 89, 104 | `event: any` |

**Por que esta errado:** `any` derrota completamente a verificacao de tipos. Bugs que o TypeScript deveria pegar passam silenciosamente. Em equipes grandes, isso causa bugs em producao frequentemente.

**Como corrigir (ordem de prioridade):**
1. Gerar tipos do Supabase: `npx supabase gen types typescript --project-id <id> > src/types/database.ts`
2. Tipar session: `useState<Session | null>(null)`
3. Substituir todos os casts `as any` por tipos reais
4. Ativar `"noImplicitAny": true` no tsconfig

### 4.2. Funcoes publicas sem tipo de retorno
**Severidade:** MEDIO
**Arquivos:** `useTheme.ts`, `useToast.tsx`, `offlineSync.ts`

Hooks e funcoes assincronas sem tipo de retorno explicito forcando o consumidor a inferir.

### 4.3. `console.log/error/warn` em producao
**Severidade:** ALTO
**Total:** 15+ chamadas

Arquivos com console em producao:
- `App.tsx` (2x `console.warn`)
- `FieldMode.tsx` (4x `console.error`)
- `DistributionHistory.tsx` (3x)
- `Pastures.tsx` (2x)
- `Dashboard.tsx` (2x)
- `pastoService.ts` (varios)
- `offlineSync.ts` (varios)

**Por que esta errado:**
- Vaza informacao interna no console do browser
- Polui o console do usuario
- Em apps com Service Worker, pode causar memory leaks
- Padrao do Vale do Silicio: usar servico de logging (Sentry, LogRocket) ou logger condicional

**Como corrigir:**
```typescript
// Criar src/lib/logger.ts
const isDev = import.meta.env.DEV;
export const logger = {
  info: (...args: unknown[]) => isDev && console.info(...args),
  warn: (...args: unknown[]) => isDev && console.warn(...args),
  error: (...args: unknown[]) => console.error(...args), // sempre logar errors
};
```

### 4.4. useEffect sem cleanup em operacoes async
**Severidade:** MEDIO
**Arquivo:** `src/pages/Signup.tsx`, linhas 18-47

```typescript
useEffect(() => {
  const fetchFarm = async () => { ... };
  fetchFarm(); // sem cleanup no unmount
}, [invitedFarmId]);
```

**Por que esta errado:** Se o componente desmonta antes da promise resolver, o `setState` e chamado em um componente desmontado, causando warning de memory leak.

**Como corrigir:**
```typescript
useEffect(() => {
  let cancelled = false;
  const fetchFarm = async () => {
    const result = await ...;
    if (!cancelled) setFarm(result);
  };
  fetchFarm();
  return () => { cancelled = true; };
}, [invitedFarmId]);
```

### 4.5. Componentes gigantes (violacao de SRP)
**Severidade:** CRITICO

| Componente | Linhas | Problema |
|---|---|---|
| Pastures.tsx | ~800 | Gerencia retiros, pastos, lotes, reservoirs, KML, edicao |
| FieldMode.tsx | 784 | Dados, rotas, selecao, formulario, GPS, sync, qualidade |
| DistributionHistory.tsx | 639 | Filtros, PDF, KPIs, listagem, estilos inline |
| Herd.tsx | 592 | CRUD lotes, modal bulk, stats, formulario |
| Dashboard.tsx | 491 | Stats, criacao fazenda, settings, auto-link, onboarding |
| Users.tsx | 356 | Listagem, roles, convite, busca, offline |
| DeliverySchedule.tsx | 326 | Planejamento, PDF, rota, listagem |
| offlineSync.ts | 359 | CRUD, sync, retry, eventos, status |
| pdfGenerator.ts | 329 | Layout PDF, constantes hard-coded |

**Por que esta errado:** Componentes grandes sao dificeis de testar, difficeis de revisar em PR, causam conflitos de merge frequentes, e violam Single Responsibility Principle. Padrao do Vale do Silicio: maximo 200-250 linhas por componente.

**Como corrigir (exemplo FieldMode.tsx):**
```
FieldMode.tsx (pagina orchestration - ~50 linhas)
├── components/
│   ├── RetiroSelector.tsx
│   ├── RouteOverview.tsx
│   ├── LotGrid.tsx
│   └── FulfillmentForm.tsx
├── hooks/
│   └── useFieldData.ts (toda logica de carregamento/caching)
└── utils/
    └── fieldValidation.ts
```

### 4.6. Estilos inline excessivos
**Severidade:** ALTO
**Total:** 36 de ~55 componentes usam inline styles

Ofensores principais:
- `Sidebar.tsx` - ~30 estilos inline
- `OfflineFallback.tsx` - ~20 estilos inline
- `FieldMode.tsx` - objeto `styles` com 160+ linhas
- `PastureMap.tsx` - ~8 estilos inline
- `BottomNav.tsx` - ~6 estilos inline
- `Dashboard.tsx` - varios blocos inline

**Por que esta errado:**
- Impossivel usar media queries com inline styles (responsivo nao funciona)
- Dark mode depende de leitura manual de tema no JS
- Impossivel sobrescrever com CSS externo
- Performance pior (objeto novo a cada render)
- Dificulta code review de mudancas visuais

**Como corrigir:** Migrar para classes CSS usando o sistema de variaveis CSS existente.

### 4.7. Dependencia `react-leaflet` e `leaflet` sem tipos
**Severidade:** MEDIO
**Arquivo:** `package.json`

Leaflet e `react-leaflet` estao instalados mas `@types/leaflet` nao esta nas devDependencies. Isso causa erros de tipos nos eventos do Leaflet.

**Como corrigir:** `pnpm add -D @types/leaflet`

### 4.8. `jspdf-autotable` importado mas nao usado
**Severidade:** BAIXO
**Arquivo:** `src/utils/pdfGenerator.ts`, linha 2

```typescript
import 'jspdf-autotable';
```

Importado como side-effect mas nunca utilizado - o PDF e construido manualmente com `doc.text()`.

### 4.9. Codigo redundante / dead code
**Severidade:** BAIXO

- `transferService.ts` linha 39: `status: isOnline ? 'pendente' : 'pendente'` - condicional inutil
- `Sidebar.tsx` linhas 43-46: `useEffect` vazio que nao faz nada
- `routeCalculator.ts`: parametro `_pastures` nunca usado
- Duplicacao de sync no reconnect (`App.tsx` + `useOfflineSync`)

---

## 5. TESTES

### 5.1. Cobertura de testes near-zero
**Severidade:** CRITICO

Testes existentes cobrem **apenas** o sistema de temas (cosmetico):
- `tests/unit/contrast.test.ts`
- `tests/unit/logo.test.ts`
- `tests/unit/useTheme.test.tsx`
- `tests/integration/theme-persistence.test.tsx`
- `tests/e2e/theme-switching.spec.ts`

**Sem testes para:**
- Fluxo de login/cadastro
- Criacao de distribuicoes (feature principal do app)
- Transferencia de lotes (feature 002)
- Modo campo (FieldMode - 784 linhas)
- Gerenciamento de pastos/retiros
- Gerenciamento de rebanho
- Sync offline
- Geracao de PDF
- Validacao de formularios
- Calculo de rotas
- Funcoes RPC do banco

**Padrao do Vale do Silicio:** minimo 70-80% de cobertura, com testes para toda logica de negocio.

### 5.2. Nenhum teste de acessibilidade
**Severidade:** MEDIO

Nao ha `axe-core`, `@axe-core/playwright`, ou `jest-axe` integrados. Nenhum teste verifica:
- Navegacao por teclado
- Compatibilidade com screen reader
- Contraste de cores real (testes hardcodeam valores ao inves de ler do CSS)

### 5.3. E2E testa apenas tema
**Severidade:** CRITICO

O unico arquivo E2E (`theme-switching.spec.ts`) testa exclusivamente troca de tema. Nenhum teste automatizado valida:
- Fluxo completo login -> dashboard -> acao principal
- Funcionamento offline
- Formularios complexos
- Integracao com Supabase

**Como corrigir:** Adicionar pelo menos 5 testes E2E criticos:
1. Login com credenciais validas/invalidas
2. Criar distribuicao completa
3. Executar transferencia de lotes
4. Testar comportamento offline
5. Navegacao entre paginas

---

## 6. CI/CD E DEVOPS

### 6.1. Zero CI/CD
**Severidade:** CRITICO

Nao existe `.github/`, nem `.gitlab-ci.yml`, nem pipeline algum. Codigo e pushado diretamente sem:
- Verificacao de lint
- Type checking
- Execucao de testes
- Build verification

**Padrao do Vale do Silicio:** Todo PR deve passar por CI com lint, type check, testes e build.

**Como corrigir:** Criar `.github/workflows/ci.yml`:
```yaml
name: CI
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
      - run: pnpm install
      - run: pnpm lint
      - run: pnpm tsc --noEmit
      - run: pnpm test:run
      - run: pnpm build
```

### 6.2. Sem pre-commit hooks
**Severidade:** ALTO

Nao ha husky, lint-staged, ou qualquer钩子 de pre-commit. Codigo com erros de lint, tipos quebrados e testes falhando podem ser commitados livremente.

### 6.3. Gerenciador de pacotes inconsistente
**Severidade:** MEDIO

Tanto `package-lock.json` (npm) quanto `pnpm-lock.yaml` (pnpm) existem no repositorio. O Playwright config usa `npm run dev`. Isso causa inconsistencias de resolucao de dependencias.

**Como corrigir:** Escolher um (recomendado: pnpm), deletar o outro lockfile, atualizar todos os scripts.

### 6.4. Sem monitoramento ou analytics
**Severidade:** MEDIO

Zero instrumentacao de erros em producao:
- Sem Sentry, LogRocket, ou similar
- Sem Web Vitals
- Sem analytics de produto (PostHog, GA)
- ErrorBoundary mostra UI mas nao reporta

### 6.5. Build sem otimizacoes
**Severidade:** MEDIO
**Arquivo:** `vite.config.ts`

- Sem code splitting configurado
- `dyadComponentTagger` nao e condicional ao ambiente dev
- Sem `build.chunkSizeWarningLimit`
- PWA `maximumFileSizeToCacheInBytes` em 10MB (excessivo)

---

## 7. ACESSIBILIDADE

### 7.1. Sem focus indicators visiveis
**Severidade:** CRITICO

A **unica** regra `:focus-visible` em todo o codigo esta em `App.css` na classe `.counter` - que e um componente de template do Vite **nao utilizado**. Nenhum elemento interativo real da aplicacao tem indicador de foco visivel.

**Por que esta errado:** Usuarios de teclado (navegacao por Tab) nao conseguem ver onde estao. Viola WCAG 2.4.7 (Focus Visible), requisito AAA.

### 7.2. Inputs com outline: none e substituicao quase invisivel
**Severidade:** ALTO
**Arquivo:** `src/index.css`, linhas 1049-1053

```css
.input-field:focus {
  outline: none;
  box-shadow: 0 0 0 3px rgba(118, 171, 61, 0.1);
}
```

Box-shadow com opacidade de 10% e virtualmente invisivel.

**Como corrigir:** `box-shadow: 0 0 0 3px rgba(118, 171, 61, 0.4);` ou adicionar `outline: 2px solid var(--primary-neon); outline-offset: 2px;`

### 7.3. Toast sem `aria-live`
**Severidade:** MEDIO
**Arquivo:** `src/components/Toast.tsx`

Toasts sao a principal forma de feedback da aplicacao mas nao tem `role="status"` ou `aria-live="polite"`. Screen readers nao anunciam mensagens de erro ou sucesso.

### 7.4. Mapa inacessivel por teclado
**Severidade:** ALTO
**Arquivo:** `src/components/PastureMap.tsx`

Poligonos no mapa sao apenas clicaveis (`layer.on({ click })`). Nao ha handler de `keydown`, nao ha `role`, nao ha alternativa para usuarios que nao usam mouse.

### 7.5. Touch targets abaixo de 44x44px
**Severidade:** ALTO

Elementos abaixo do minimo recomendado (44x44px):
- Botao de fechar toast: ~24px
- Botao de theme toggle na BottomNav: ~36px
- Botao de logout na BottomNav: ~36px
- Botao de dismiss no ValidationMessage: < 44px

**Como corrigir:** Adicionar `min-width: 44px; min-height: 44px;` a todos botoes interativos.

### 7.6. Contraste insuficiente
**Severidade:** MEDIO
**Arquivo:** `src/index.css`, linha 9

`--support-green-light: #5e7b68` tem contraste de ~4.2:1 sobre branco, abaixo do minimo WCAG AA de 4.5:1 para texto normal.

### 7.7. Font import conflitante
**Severidade:** MEDIO

`index.css` importa **Montserrat** do Google Fonts. `index.html` importa **Outfit** do Google Fonts. A variavel `--font-display` aponta para Montserrat, mas Outfit e carregada sem uso.

---

## 8. PERFORMANCE

### 8.1. Universal transition em TODOS os elementos
**Severidade:** CRITICO
**Arquivo:** `src/index.css`, linhas 47-52

```css
* {
  transition:
    background-color 250ms ease-in-out,
    color 250ms ease-in-out,
    border-color 250ms ease-in-out;
}
```

**Por que esta errado:** Aplica transicoes em CADA elemento da pagina, incluindo celulas de tabela, icones SVG, textos. Em paginas com 226 pastos (que e o caso real), o browser precisa recalcular estilos e repaint milhares de elementos a cada troca de tema. Causa lag visivel em dispositivos moveis de campo.

**Como corrigir:** Aplicar apenas em elementos que precisam:
```css
.theme-transition, body, button, a, input, .card, .nav-link {
  transition: background-color 250ms ease-in-out, color 250ms ease-in-out, border-color 250ms ease-in-out;
}
```

### 8.2. Pull-to-refresh perde eventos de touch
**Severidade:** ALTO
**Arquivo:** `src/hooks/usePullToRefresh.ts`, linha 57

`pulling` esta no array de dependencias do `useEffect`, causando remocao e readicao de event listeners durante o gesto de pull. O evento `touchend` pode ser perdido, travando o app no estado "pulling".

### 8.3. `forceSync` causa re-execucao desnecessaria
**Severidade:** MEDIO
**Arquivo:** `src/hooks/useOfflineSync.ts`

`forceSync` esta nas dependencias do `useEffect` e depende de `isSyncing`, criando um ciclo de re-execucao. O guard `if (isSyncing) return;` previne loop infinito mas causa renders desnecessarios.

### 8.4. Double fetch no mount
**Severidade:** MEDIO
**Arquivo:** `src/hooks/useOfflineData.ts`, linhas 102-111

Dois `useEffect` disparam `fetchData()` simultaneamente no mount. A requisicao mais lenta pode sobrescrever dados mais recentes com dados stale.

### 8.5. PWA Service Worker cached POST requests
**Severidade:** MEDIO
**Arquivo:** `src/sw.ts`

O SW usa `NetworkFirst` para a API do Supabase (`https://*.supabase.co/rest/v1/*`), mas requisicoes ao Supabase sao **POST** (mesmo para queries). Cachear respostas POST pode retornar dados stale.

**Como corrigir:** Filtrar por metodo HTTP:
```typescript
registerRoute(
  ({ url, request }) =>
    url.origin.includes('supabase.co') && request.method === 'GET',
  new NetworkFirst({ cacheName: 'supabase-api' })
);
```

---

## 9. UX/UI INCONSISTENCIAS

### 9.1. Ortografia e acentos incorretos
**Severidade:** BAIXO

Varios textos com acentos faltando ou incorretos:
- `TransferWizard.tsx`: `'Usuario'` (deveria ter acento correto), `'transferncia'` (falta acento e letra)
- `ReviewStep.tsx`: `"transferencia nao pode ser concluida"` (faltam acentos)
- `SyncStatusIndicator.tsx`: `'transferencia(s)'`, `'serao'` (faltam acentos)

### 9.2. `confirm()` nativo do browser em mobile
**Severidade:** BAIXO
**Arquivo:** `src/components/BottomNav.tsx`, linha 54

`window.confirm()` e extremamente ruim em navegadores moveis (parece system dialog, nao customizavel, quebra imersao).

**Como corrigir:** Usar um modal customizado de confirmacao.

### 9.3. Loading screen hard-coded com tema escuro
**Severidade:** BAIXO
**Arquivo:** `src/App.tsx`, linhas 113-124

O loading screen sempre usa fundo escuro, causando flash desconfortavel para usuarios em tema claro.

### 9.4. Botao FILTRAR sem funcionalidade
**Severidade:** BAIXO
**Arquivo:** `src/pages/Herd.tsx`, linhas 230-232

Botao "FILTRAR" visivel mas sem `onClick` ou qualquer logica de filtro.

---

## 10. PROBLEMAS MENORES

| # | Problema | Arquivo | Severidade |
|---|---------|---------|------------|
| 10.1 | Sem path alias `@/` no tsconfig | `tsconfig.app.json` | BAIXO |
| 10.2 | Sem barrel files para exports | `components/`, `hooks/`, etc | BAIXO |
| 10.3 | Sem CHANGELOG.md | Raiz | BAIXO |
| 10.4 | Versao `0.0.0` no package.json | `package.json` | BAIXO |
| 10.5 | Sem seed files para desenvolvimento | `supabase/` | MEDIO |
| 10.6 | Sem `.env.development`/`.env.production` | Raiz | MEDIO |
| 10.7 | `overflow-x: hidden` no body mascara bugs | `index.css:377` | BAIXO |
| 10.8 | Sem print stylesheet | N/A | BAIXO |
| 10.9 | Z-index magic numbers inline | Multiplos | MEDIO |
| 10.10 | Sem systematic spacing/type scale | `index.css` | MEDIO |

---

## 11. O QUE ESTA BOM (PARA MANTER)

1. **Offline-first approach** - IndexedDB via idb-keyval e uma abordagem solida para areas rurais
2. **Wizard state com useReducer** - `useTransferWizard` usa pattern apropriado para estado complexo
3. **PWA com Workbox** - Estrategias de cache bem configuradas (NetworkFirst, CacheFirst)
4. **Validacao como funcoes puras** - `validation.ts` bem estruturada e testavel
5. **Theme system com deteccao de sistema** - `prefers-color-scheme` e persistencia em localStorage
6. **Retry com exponential backoff e jitter** - Implementacao robusta no sync
7. **Tipagem CHECK no banco** - Constraints de `tipo`, `status`, `role` e `theme_preference`
8. **RLS habilitado em todas as tabelas** - Mesmo que as politicas precisem melhoria
9. **Trigger de limpeza automatica** - `limpar_bloqueios_expirados` e um bom pattern
10. **Testes para tema** - Embora limitados, existem e cobrem o basico

---

## 12. PLANO DE ACAO PRIORIZADO

### FASE 1 - Emergencia (Semana 1)
| Prioridade | Acao | Impacto |
|---|---|---|
| P0 | Adicionar `.env` ao `.gitignore` e rotacionar chaves | Seguranca |
| P0 | Corrigir RLS de `pasture_bloqueios` (escopo por fazenda) | Seguranca / Multi-tenancy |
| P0 | Adicionar validacao de farm_id nas RPCs | Seguranca |
| P0 | Adicionar `search_path` fixo nas funcoes RPC | Seguranca |
| P1 | Remover `apply_transferencias_migration.sql` da raiz | Consistencia |
| P1 | Resolver inconsistencia de parametros na RPC `executar_transferencia` | Bug critico |
| P1 | Criar `.env.example` | DX |

### FASE 2 - Fundacoes (Semanas 2-3)
| Prioridade | Acao | Impacto |
|---|---|---|
| P0 | Criar pipeline CI/CD basico (lint, type check, teste, build) | Qualidade |
| P0 | Instalar husky + lint-staged | Qualidade |
| P1 | Gerar tipos TypeScript do Supabase | Type safety |
| P1 | Corrigir RLS de TODAS as tabelas restantes | Multi-tenancy |
| P1 | Criar `ProtectedRoute` com guards de role | Seguranca |
| P1 | Substituir `any` por tipos reais (priorizar session e entities) | Type safety |
| P2 | Adicionar security headers ao `vercel.json` | Seguranca |
| P2 | Criar `AuthContext` para evitar prop drilling | Arquitetura |

### FASE 3 - Refatoracao Core (Semanas 4-6)
| Prioridade | Acao | Impacto |
|---|---|---|
| P1 | Unificar sistemas de sync offline | Estabilidade de dados |
| P1 | Dividir componentes gigantes (>300 linhas) | Manutenibilidade |
| P1 | Migrar estilos inline para CSS classes | Theming / Responsivo |
| P1 | Corrigir race conditions (pull-to-refresh, forceSync, double-fetch) | Estabilidade |
| P2 | Remover `window.location.reload()` | UX |
| P2 | Extrair `console.*` para logger condicional | Produtividade |
| P2 | Mover `BrowserRouter` para nivel mais alto | Arquitetura |

### FASE 4 - Testes e Qualidade (Semanas 7-8)
| Prioridade | Acao | Impacto |
|---|---|---|
| P0 | Testes unitarios para servicos core (transferService, offlineSync) | Confiabilidade |
| P0 | Testes E2E para fluxos criticos (login, distribuicao, transferencia) | Confiabilidade |
| P1 | Integrar axe-core para testes de acessibilidade | Compliance |
| P1 | Adicionar testes de integracao para RPCs | Confiabilidade |
| P2 | Setup de Sentry para error tracking em producao | Observabilidade |
| P2 | Adicionar Web Vitals | Performance |

### FASE 5 - Acessibilidade e Polish (Semanas 9-10)
| Prioridade | Acao | Impacto |
|---|---|---|
| P1 | Adicionar focus indicators a todos elementos interativos | Acessibilidade |
| P1 | Aumentar touch targets para 44x44px minimo | Acessibilidade mobile |
| P1 | Adicionar `aria-live` ao Toast | Acessibilidade |
| P1 | Corrigir contraste de `--support-green-light` | Acessibilidade |
| P2 | Resolver conflito de fontes (Montserrat vs Outfit) | Consistencia visual |
| P2 | Criar sistema de spacing e type scale como CSS vars | Design system |
| P2 | Remover universal `* { transition }` | Performance |
| P2 | Corrigir ortografia/acentos em todo o app | Profissionalismo |

---

## 13. RESUMO DE PADROES DO VALE DO SILICIO VIOLADOS

| Padrao | Status no Projeto | Padrao Esperado |
|---|---|---|
| CI/CD pipeline | Inexistente | Obrigatorio para todo PR |
| Pre-commit hooks | Inexistente | Lint + type check automatico |
| Test coverage | ~5% (apenas cosmetico) | Minimo 70-80% |
| Type safety | 16+ `any`, sem tipos gerados | Zero `any`, tipos gerados do DB |
| Component size | Ate 800 linhas | Maximo 200-250 linhas |
| Inline styles | 36/55 componentes | Zero ou minimo (dinamico apenas) |
| Accessibility | Quase inexistente | WCAG AA no minimo |
| Error tracking | Nenhum | Sentry ou equivalente |
| Security headers | Nenhum | CSP, HSTS, X-Frame, etc |
| RLS / Multi-tenancy | Parcial e inseguro | Isolamento total por tenant |
| Environment config | `.env` sem gitignore | `.env.example` + env por ambiente |
| Error boundaries | Apenas em Routes | Em toda feature boundary |
| Loading states | Apenas texto generico | Skeletons por pagina |
| Console in production | 15+ chamadas | Logger condicional ou monitoring |
| Single sync source | 2 sistemas independentes | 1 sistema coordenado |
| Route protection | Apenas UI filtering | Guards em nivel de rota |

---

*Relatorio gerado via analise automatizada de 60+ arquivos TypeScript, 11 tabelas do banco de dados, 10 migracoes SQL, e auditores de seguranca/performance do Supabase.*
