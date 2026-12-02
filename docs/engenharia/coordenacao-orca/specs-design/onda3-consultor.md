# Onda 3B · Rotina do consultor

Leia primeiro e siga `.orca-specs/briefing-comum.md` (nesta worktree).

**Página do Paper:** crie `04 · Consultor`. **Seu diário:** `docs/produto/central-maxima/prototipos/onda-3-consultor.md`.

Use as molduras da página 02 (menu lateral no PC, barra inferior no celular). Desenhe **PC e celular**.

## Telas (inventário, seção 3.1 e 3.2)
- **T-100 Meu dia** e **T-101 Carteira** (nota de saúde sem satisfação para o consultor, semáforo por área, renovação, última visita, filtros).
- T-102 Agenda (semana e mês; frequência contratada × feita; prazos de entrega); T-103 Roteiro da semana no mapa.
- **T-104 Visita em andamento** (celular, offline): check-in GPS; roteiro (ok/atenção/problema + foto + gerar ação); lançamentos de campo pelo consultor; áudio; km com foto do odômetro; check-out.
- T-105 Relatório de visita (editor com "rascunho por IA"); T-106 Alertas (tratar com justificativa, gerar ação); T-107 Ações (validar concluídas); T-108 Despesas e km; T-109 Conhecimento e trilha; T-110 Assistente de IA (conversa com fontes e ações para confirmar; cota); T-111 Busca; T-112 Notificações; T-113 Previsão de núcleo da carteira.
- T-120 Novo cliente (CPF/CNPJ com bloqueio de duplicado, sócios, fazendas); **T-121 Assistente de implantação** (etapas salvas, offline, retomável: fazenda → retiros → pastos (desenho e importação KML) → lotes (composição, era estimada, raça) → cochos → estoque inicial → usuários → abrir a fazenda).

## Paridade obrigatória
A importação de pastos (`src/features/pastures/components/PastureImportacaoPage.tsx`) e o cadastro de lotes em massa (`src/features/herd/components/BulkLotForm.tsx`) precisam aparecer dentro do assistente de implantação. Diário: tabela "componente atual → prancheta".
