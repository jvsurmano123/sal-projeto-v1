> **Antes de codar, leia [`docs/engenharia/regras-essenciais.md`](docs/engenharia/regras-essenciais.md)** (modo entrega, D-1024): é a única leitura obrigatória, junto com o ticket. O [`manual.md`](docs/engenharia/manual.md) e o [`checklist-revisao.md`](docs/engenharia/checklist-revisao.md) são consulta e estão congelados até a primeira entrega (D-1021).
> **Paper como referência visual** da Central Máxima: se existir prancheta, siga-a; se não existir, a tela segue o `DESIGN.md` e o padrão das telas que já existem (D-1024 suspende a ENG-161 até a primeira entrega).
> **Arquitetura**: siga a [ADR 0010](docs/adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md) (camadas, portas e adaptadores, SOLID); copie o molde do exemplo.
> **Código sem comentários**: nenhum comentário no código; o porquê vai no teste, no commit, no PR e nas ADRs (ENG-199).

SEMPRE FALE COMIGO EM PORTUGUES DO BRASIL.
SEMPRE CRIE AS DOCUMENTAÇÕES EM PT-BR
Use o MCP do Supabase só para consultar e entender o banco de dados. Mudanças no banco só por migration versionada, revisada e aplicada pelo pipeline (D-731; manual ENG-070 e seguintes).
Use o mcp do context 7 para achar documentações de dependencias antes de instalar e para resolver problemas de versões ou conflitos.
Sempre use @DESIGN.md como padrão de design do meu sistema --> Ele é a fonte de verdade para qualquer coisa relacionado ao nosso sistema.

# AMBIENTE E VARIÁVEIS

- **Homologação (Supabase)**: o projeto `central-maxima-teste` (ref `znbkwjirbxcnujlgzkfa`, URL `https://znbkwjirbxcnujlgzkfa.supabase.co`, região `sa-east-1`) é a **homologação** da Central (D-997). Os agentes **nunca gravam** nela: os dados de teste são dela, e o aceite da diretoria não pode ser sujado por experimento. O MCP do Supabase (`project_id` = `znbkwjirbxcnujlgzkfa`) serve só para **ler** a homologação e entender o banco.
- **Testes de banco dos agentes**: rodam no **Supabase local do CI**, que sobe a cada PR (`pnpm banco:subir` + `pnpm banco:testar`). Na VPS compartilhada, nunca rode `supabase start` nem `banco:subir`: a prova de banco é o job `banco` do CI. Só suba o Supabase local numa máquina com folga.
- **Produção**: `ayilvxvjutisbaukhmyw` (`central-maxima-producao`) nunca é usada por agente, para teste ou leitura. `vyqhrmmhimrrmdufnzdn` (app atual) e `omnbwnwskhckqgekqidx` também nunca são destino de migration, de Vault, de função ou de teste. Detalhes em `docs/deploy-ambientes.md`.

- Gerenciador de pacotes: SOMENTE pnpm (`pnpm install --frozen-lockfile`).
- O `.env` NÃO é versionado. Copie `.env.example` para `.env.local` e use um projeto Supabase de TESTE; nunca o de produção. Guia e passo da Vercel em `docs/deploy-ambientes.md`.
- Nunca grave nem exiba chaves em código, logs ou PRs. Chave `service_role`/`secret` jamais vai para o front-end (o build recusa).

# REGRAS DE ESTILIZAÇÃO — NUNCA USE CSS HARDCODED

## 1. SEMPRE use tokens semânticos do Tailwind (nunca hex codes diretos)

O design system está configurado em `src/index.css` via CSS custom properties (@theme inline).
TODAS as cores devem ser referenciadas por classes Tailwind semânticas:

### CORES — use as classes, NUNCA `bg-[#xxx]`, `text-[#xxx]`, `border-[#xxx]`

| NUNCA use | USE |
|-----------|-----|
| `bg-[#4a7c3f]` | `bg-primary` ou `bg-signal` |
| `text-[#2b1f14]` | `text-foreground` |
| `text-[#6b5e4f]` | `text-muted-foreground` |
| `border-[#d4cec2]` | `border-border` |
| `bg-[#fafaf5]` | `bg-background` |
| `bg-[#f0ede6]` | `bg-secondary` ou `bg-muted` |
| `text-[#a83a2a]` | `text-destructive` |
| `bg-[#c4943a]` | `bg-accent` |
| `text-[#ffffff]` | `text-primary-foreground` |
| `bg-[#1a1814]` | `bg-card` (dark mode automático) |
| `text-[#a09888]` | `text-muted-foreground` (dark mode automático) |
| `border-[#3a3630]` | `border-border` (dark mode automático) |

### RAIO — use as classes de radius do shadcn, nunca valores arbitrários

| NUNCA use | USE |
|-----------|-----|
| `rounded-[24px]` | `rounded-none` (padrão Máxima = 0px) |
| `rounded-[8px]` | `rounded-none` |
| `rounded-[12px]` | `rounded-none` |
| `rounded-[16px]` | `rounded-none` |
| `rounded-[20px]` | `rounded-none` |
| `rounded-full` (em botões/cards) | `rounded-none` |
| `rounded-full` (em avatares/switches) | `rounded-full` (circular é ok) |
| `rounded-[3px]` (em badges) | `rounded-[3px]` (badges = 3px é ok) |

### FONTES — use as variáveis CSS

| NUNCA use | USE |
|-----------|-----|
| `font-['Inter']` | `font-body` (var(--font-body)) |
| `font-['Newsreader']` | `font-display` (var(--font-display)) |
| `font-['Switzer']` | `font-body` (substituído por Inter) |

## 2. NUNCA use `style={{}}` com cores hardcoded

Se precisar de estilo inline, use `var(--nome-da-variavel)`:

```tsx
// CORRETO
style={{ backgroundColor: 'var(--signal)' }}
style={{ color: 'var(--foreground)' }}

// NUNCA
style={{ backgroundColor: '#4a7c3f' }}
style={{ color: '#2b1f14' }}
```

Prefira sempre classes Tailwind. Só use `style` quando for dinâmico (ex: gráficos, progress bars).

## 3. NUNCA use cores do Tailwind não-semânticas

| NUNCA use | USE |
|-----------|-----|
| `text-green-500` | `text-signal` |
| `bg-green-500` | `bg-signal` |
| `text-red-500` | `text-destructive` |
| `bg-red-500` | `bg-destructive` |
| `text-amber-400` | `text-muted-foreground` |
| `text-orange-500` | `text-muted-foreground` |
| `text-blue-500` | `text-signal` (Máxima usa verde como link) |
| `bg-gray-100` | `bg-secondary` ou `bg-muted` |
| `border-gray-200` | `border-border` |

## 4. SEMPRE use `border-border` (nunca `border-[#xxx]` ou `border-gray-X`)

O token `--border` do DESIGN.md muda entre light (`#d4cec2`) e dark (`#3a3630`).
Usar `border-border` garante que funcione nos dois temas.

## 5. Design system swap — mágica com 1 arquivo

Se todas as regras acima forem seguidas, trocar o design system inteiro é só editar `src/index.css`.
Nenhuma página ou componente precisa ser alterado.
