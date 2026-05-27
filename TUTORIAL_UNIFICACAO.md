# Tutorial — Sistema Unificado Máxima Agronegócios

**Data**: 2026-05-27

---

## 1. O Que Mudou

Antes eram 2 bancos separados, 2 logins, sem comunicação entre os sistemas:

```
ANTES
Painel (miscrel)              App Sal (vyqhrm)
├── 12 usuários               ├── 21 usuários
├── 25 fazendas               ├── 4 fazendas
├── Dashboard + Financeiro    ├── Distribuição + Transferências
└── Login: email@painel       └── Login: email@appsal
        ⛔ Dados não se comunicavam
```

Agora é 1 banco só, 1 login, todos os dados juntos:

```
DEPOIS — Banco Unificado (miscrel)
├── 30 usuários (12 + 18 novos, 3 unificados)
├── 27 fazendas
├── 574 pastos
├── 56 fórmulas de sal
├── 79 lotes | 156 distribuições | 154 transferências
├── 611 contas financeiras | 2.481 lançamentos
└── UM login para ambos os apps
```

---

## 2. Como Fazer o App Sal Apontar para o Banco Unificado

### Passo 1: Editar o arquivo `.env` do App Sal

No diretório `sal-distribuicao/`, edite o arquivo `.env`:

```env
# ANTES (apagar ou comentar)
# VITE_SUPABASE_URL=https://vyqhrmmhimrrmdufnzdn.supabase.co
# VITE_SUPABASE_ANON_KEY=eyJh...

# DEPOIS (novo banco unificado)
VITE_SUPABASE_URL=https://miscreleiftjmzkmtyyh.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1pc2NyZWxlaWZ0am16a210eXloIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MTYwMDgsImV4cCI6MjA4MzE5MjAwOH0.5a33_KTlsRRPbyZ_VtVxdv9ZNQHVwn8kzzgD_5f72Ho
```

### Passo 2: Atualizar os tipos TypeScript

No diretório `sal-distribuicao/src/types/index.ts`, adicionar os campos novos:

```typescript
// Farm — adicionar campos que vieram do Painel
export interface Farm {
  id: string;
  name: string;
  owner_id: string;
  bag_weight_kg: number;        // NOVO
  vehicle_capacity_kg: number;  // NOVO
  created_at: string;
}

// Profile — adicionar campos
export interface Profile {
  id: string;
  farm_id: string | null;
  role: 'admin' | 'controller' | 'foreman' | 'cowboy' | 'supplementer' | 'viewer';
  full_name: string;
  email?: string;              // NOVO
  whatsapp_number?: string;    // NOVO
  theme_preference?: 'light' | 'dark' | 'auto';
  created_at: string;
}

// Supplement — campos do Painel
export interface Supplement {
  id: string;
  farm_id: string;
  name: string;
  consumption_g_day: number;
  animal_category?: string;     // NOVO
  description?: string;         // NOVO
  valid_from_month?: number;    // NOVO
  valid_to_month?: number;      // NOVO
  updated_at?: string;          // NOVO
  created_at?: string;
}
```

### Passo 3: Testar

```bash
cd sal-distribuicao
npm run dev
```

Abrir no navegador e verificar se:
- Login funciona com usuários migrados
- Pastos aparecem (574)
- Lotes aparecem (79)
- Histórico de distribuições aparece (156)
- Transferências aparecem (154)

### Rollback (se algo quebrar)

É só voltar o `.env` para o valor antigo. 30 segundos.

---

## 3. Como Logar no Sistema Unificado

### Usuários que já existiam no Painel (12 pessoas)

**Nada mudou.** Login e senha continuam os mesmos. Seu perfil ganhou o cargo `viewer` por padrão.

| Email | Cargo |
|---|---|
| adrienne_daibert@... | viewer |
| agrochapada@... | **admin** |
| agrojj@... | viewer |
| corrego_fundo@... | viewer |
| gleice@... | viewer |
| julio_simoes@... | viewer |
| miro@... | viewer |
| moacir@... | viewer |
| rodrigo_malta@... | viewer |
| santo_urbano@... | **admin** |
| teste@teste.com | viewer |
| tfstamato@... | viewer |

### Usuários que vieram do App Sal (18 pessoas)

**Precisam redefinir a senha.** Como os usuários foram recriados no novo banco, a senha antiga não funciona mais. Cada um deve:

1. Ir até a tela de login do App Sal ou Painel
2. Clicar em **"Esqueci minha senha"**
3. Digitar o email
4. Receber o link de redefinição no email
5. Criar uma nova senha

| Email | Cargo | Fazenda |
|---|---|---|
| admin@maxima.com | admin | — |
| adrianosantoz495@gmail.com | foreman | Agrochapada |
| agro@teste.com | — | — |
| dc4854019@gmail.com | foreman | Agrochapada |
| joao.com.batista.jm@gmail.com | foreman | Agrochapada |
| joao@batista.com | — | — |
| joao@teste.com | foreman | — |
| joaobatista@agrochapada.com | foreman | — |
| jose@agrochapada.com | foreman | Agrochapada |
| jose@agrochapada.com.br | foreman | — |
| josedanilo@agrochapda.com.br | cowboy | — |
| marcelo@agrochapada.com | foreman | Agrochapada |
| moacyrfregonesi@... | admin | Santa Thereza |
| pedro@teste.com | — | — |
| pedro2@teste.com | — | — |
| raimundo@stathereza.com.br | foreman | Santa Thereza |
| sal@agrochapada.com | supplementer | Agrochapada |
| test_subagente@example.com | admin | Fazenda de Teste |

### Usuários duplicados (3 pessoas — mesmo email nos dois sistemas)

O perfil foi unificado. O login do Painel prevaleceu, mas os cargos do App Sal foram aplicados:

| Email | Cargo |
|---|---|
| agrochapada@... | **admin** |
| santo_urbano@... | **admin** |
| teste@teste.com | viewer |

---

## 4. Como as Coisas Funcionam Agora

### 4.1 Sistema de Cargos (RBAC)

| Cargo | Painel | App Sal |
|---|---|---|
| **admin** | Acesso total, todas fazendas | Acesso total, aprova transferências, gerencia tudo |
| **controller** | View todas fazendas + financeiro | Aprova transferências |
| **foreman** | View fazenda do seu retiro | Gerencia retiro, aprova transferências no seu retiro |
| **cowboy** | View limitado | Registra entregas, checklist, faz transferências |
| **supplementer** | — | Registra distribuição de sal |
| **viewer** | Somente leitura | — |

### 4.2 Fluxo de Trabalho Diário

```
MANHÃ — Capataz (foreman) abre o App Sal
  ├── Ver notificações de transferências pendentes
  ├── Aprovar/rejeitar transferências do dia anterior
  └── Verificar lotes e contagem de animais

DURANTE O DIA — Peão (cowboy/supplementer) no campo
  ├── Abrir App Sal → Modo Campo (funciona offline)
  ├── Registrar distribuição de sal (lote, quantidade, fotos)
  ├── Checklist do cocho (qualidade, sacos antes/depois)
  └── Fazer transferência de animais entre pastos

FIM DO DIA — Admin/Controller no escritório
  ├── Abrir Painel → Dashboard
  ├── Ver dados operacionais do dia (distribuições, transferências)
  ├── Lançar dados financeiros (contas, orçado vs realizado)
  └── Analisar relatórios de pastagem e confinamento
```

### 4.3 Qual App Usar Para Quê

| Tarefa | App | Online/Offline |
|---|---|---|
| Registrar entrega de sal | **App Sal** | Offline OK |
| Checklist de cocho/reservatório | **App Sal** | Offline OK |
| Transferir lote entre pastos | **App Sal** | Offline OK |
| Aprovar transferência | **App Sal** | Online |
| Ver dashboard de indicadores | **Painel** | Online |
| Lançar dados financeiros | **Painel** | Online |
| Cadastrar fórmula de sal | **Painel** | Online |
| Ver relatório de consumo | **Painel** | Online |
| Cadastrar pasto novo | **App Sal** | Offline OK |
| Meta e orçamento | **Painel** | Online |
| Reconciliação bancária IA | **Painel** | Online |

### 4.4 Dados que Agora se Comunicam

- Um pasto cadastrado no **App Sal** aparece automaticamente no **Painel**
- Uma distribuição de sal feita no **App Sal** pode ser vista no relatório do **Painel**
- Uma fórmula de sal cadastrada no **Painel** pode ser usada nos lotes do **App Sal**
- O financeiro lançado no **Painel** usa os mesmos centros de custo das fazendas

---

## 5. Projetos Supabase — O Que Aconteceu

| Projeto | Status |
|---|---|
| `miscreleiftjmzkmtyyh` (Painel 2) | **Banco unificado ativo** — ambos os apps apontam aqui |
| `vyqhrmmhimrrmdufnzdn` (sal-distribuicao) | **Backup histórico** — manter read-only por 30 dias, depois pausar |
| `nhzhirximdztxbvdbcgn` (benchimarking) | Isolado — não faz parte da unificação |
| `omnbwnwskhckqgekqidx` (maxima-agro-intel) | Isolado — análises de solo |

---

## 6. Perguntas Frequentes

### "E se algo quebrar?"

Reverta o `.env` do App Sal em 30 segundos:
```env
VITE_SUPABASE_URL=https://vyqhrmmhimrrmdufnzdn.supabase.co
```
O banco antigo do App Sal **não foi alterado** — continua lá, intacto.

### "Meus dados do App Sal antigo ainda existem?"

Sim. O projeto `vyqhrmmhimrrmdufnzdn` continua ativo com todos os dados. Ele só não recebe mais dados novos depois que o App Sal for apontado para o banco unificado.

### "Como faço backup agora?"

O backup é feito no projeto `miscreleiftjmzkmtyyh`:
1. Dashboard do Supabase → Database → Backups → Create Backup
2. Ou via CLI: `supabase db dump --project-ref miscreleiftjmzkmtyyh`

### "Preciso mudar o Painel também?"

O Painel já estava no banco `miscreleiftjmzkmtyyh`. Não precisa mudar nada no `.env` dele. Só precisa regenerar os tipos TypeScript para incluir as novas tabelas:

```bash
cd "Painel de gestão - Máxima - cópia"
npx supabase gen types typescript --project-ref miscreleiftjmzkmtyyh > src/integrations/supabase/types.ts
```

---

## 7. Resumo para a Equipe

> **App Sal** = App de campo. Usa no celular, funciona sem internet. Registra sal, checklist, transferência.
> 
> **Painel** = App de escritório. Usa no computador, precisa de internet. Mostra dashboards, financeiro, metas.
>
> **Mesmo login** para os dois. Se não souber a senha, clica em "Esqueci minha senha".
