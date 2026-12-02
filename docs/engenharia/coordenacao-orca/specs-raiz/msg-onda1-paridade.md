Regra nova do dono (D-844): o redesenho precisa cobrir TUDO o que está ativo hoje no produto. Nada pode sumir.

Para a sua onda (design system), isso significa:
1. Leia a nova seção 11 do inventário, que ainda não está na main. Rode `git fetch origin` e depois `git show origin/docs/paridade-telas:docs/produto/central-maxima/inventario-de-telas.md` (seção "11. Paridade com o app atual").
2. Inclua no design system os componentes que as telas atuais exigem (seção 11.4): assistente em etapas (stepper da transferência), gráfico de rosca (eficiência de área), gráfico cruzado (invasoras), cartão de lote com marca, seletor de retiro/lote do campo, barra de progresso da rota, painel de lançamento retroativo, painel de exportação (PDF/Excel) e contador de pendências.
3. Antes de criar um componente, olhe como ele existe hoje em `src/features/**/components` e em `src/components/ui`, para preservar o comportamento e as informações que ele mostra. O visual pode melhorar; a funcionalidade não pode se perder.
4. Registre no diário (`prototipos.md`) quais componentes atuais você cobriu.

Não faça merge nem cherry-pick da branch docs/paridade-telas. Só leia.
