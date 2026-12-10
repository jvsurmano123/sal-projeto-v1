> **Única leitura obrigatória: [`docs/engenharia/regras-essenciais.md`](docs/engenharia/regras-essenciais.md)** (modo entrega, D-1024), junto com o ticket do seu módulo. O resto de `docs/engenharia/` é consulta.

SEMPRE FALE COMIGO EM PORTUGUES DO BRASIL.
SEMPRE CRIE AS DOCUMENTAÇÕES EM PT-BR.

# Segurança e ambientes

- **Produção nunca.** Nenhum agente usa `ayilvxvjutisbaukhmyw` (`central-maxima-producao`) para teste ou para leitura. Os projetos `vyqhrmmhimrrmdufnzdn` (app atual) e `omnbwnwskhckqgekqidx` também nunca são destino de migration, de Vault, de função ou de teste. Detalhes em `docs/deploy-ambientes.md`.
- **Homologação** (`znbkwjirbxcnujlgzkfa`, `central-maxima-teste`, D-997): o MCP do Supabase só **lê** esse projeto, para entender o banco. Nenhum agente grava nele.
- **Banco:**
  - toda mudança é uma migration versionada, aplicada pelo pipeline, que **só acrescenta** (D-731, D-998);
  - o teste de banco roda no Supabase local do CI;
  - na VPS, nunca rode `supabase start` nem `banco:subir`.
- **Chaves:**
  - nunca grave nem exiba uma chave em código, log ou PR, nem em teste: gere em tempo de execução;
  - a chave `service_role`/`secret` nunca vai para o front-end;
  - o `.env` não é versionado (veja o `.env.example`).
- **Antes de cada push:** `gitleaks git --config .gitleaks.toml --redact --log-opts="origin/main..HEAD" .`

# Código

- **Pacotes:** só pnpm (`pnpm install --frozen-lockfile`). Use o Context7 para a documentação e as versões das dependências.
- **Arquitetura:** siga a [ADR 0010](docs/adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md). A regra fica no domínio, o caso de uso na aplicação e o fornecedor só dentro de um adaptador.
- **Comentários:** nenhum comentário no código. O porquê vai no teste, no commit e no PR.

# Visual: `DESIGN.md` e tokens

- O [`DESIGN.md`](DESIGN.md) é o padrão visual. Se houver prancheta no Paper, use como referência; se não houver, siga o `DESIGN.md` e o padrão das telas que já existem.
- **Só classes semânticas do Tailwind**, definidas em `src/index.css`:
  - cores: `bg-primary`, `bg-signal`, `text-foreground`, `text-muted-foreground`, `bg-background`, `bg-card`, `bg-secondary`, `bg-muted`, `text-destructive`, `bg-accent`, `border-border` e `border-input`;
  - **nunca** hex (`bg-[#…]`, `text-[#…]`, `style={{ color: '#…' }}`) nem cor crua do Tailwind (`text-green-500`, `bg-gray-100`…);
  - em estilo inline, só `var(--token)`, e só quando o valor é dinâmico (gráfico, barra de progresso).
- **Raio:**
  - `rounded-none` em botão, campo e cartão;
  - `rounded-[3px]` só em badge e chip;
  - `rounded-full` só em avatar, switch, botão de voz e contador.
- **Fontes:** `font-display` (Newsreader) nos títulos de 24 px ou mais, e `font-body` (Inter) no resto.
