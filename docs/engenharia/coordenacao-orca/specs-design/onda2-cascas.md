# Onda 2 · Cascas, navegação e estados

Leia primeiro e siga `.orca-specs/briefing-comum.md` (nesta worktree).

**Página do Paper:** crie `02 · Cascas e navegação`.
**Seu diário:** `docs/produto/central-maxima/prototipos/onda-2-cascas.md` (crie a pasta).

## Telas
1. **S-01 Máxima · PC**: menu lateral recolhível, com os itens por papel (consultor, gestor, diretoria, diretoria técnica, seção 1.2 do inventário); busca global; sino de notificações; assistente de IA; perfil. Mostre o menu aberto e recolhido.
2. **S-02 Máxima · celular**: barra inferior (Meu dia, Carteira, Agenda, Alertas, Mais) e a tela "Mais".
3. **Página do cliente** (D-841): cabeçalho (cliente, **seletor de fazenda com "Consolidado"**, saúde, consultores, previsão do tempo, atalhos: nova visita, nova ação, baixar fazenda para offline) e as **abas** Visão, Rebanho, Nutrição, Pastagem, Planos, Estoque, Rotina, Documentos, Cadastro. Em PC e celular. O conteúdo das abas fica com as próximas ondas: use um esqueleto.
4. **S-03 Fazenda · dono/gerente**: casca e menu (Entregas, Ações, Aprovações, Estoque, Documentos, Equipe, Histórico de distribuições, Ajuda). A home é o PBC (só o esqueleto).
5. **S-04 Campo**: casca com a **faixa de sincronização** (T-501) e a **grade de módulos** (T-500), por perfil (capataz, vaqueiro, suplementador, conforme a matriz D-058). Tema claro padrão (D-856).
6. **Estados transversais**, aplicados a uma casca: carregando (skeleton), vazio, offline, erro e sem permissão. Inclua **T-009** (sem fazenda, sessão expirada, convite inválido, "peça um convite" no lugar do cadastro aberto, D-845).
7. **Overlays transversais**: busca global (T-111), central de notificações (T-112), painel do assistente de IA (T-110, só a moldura) e o seletor de fazenda aberto.

## Paridade
Leia `src/features/layout/components/AppLayout.tsx` e as rotas do `src/App.tsx`. **Todo item de menu que existe hoje precisa ter lugar** nas novas cascas (seção 11.1 do inventário). Registre no diário a tabela "item de menu atual → onde ficou".
