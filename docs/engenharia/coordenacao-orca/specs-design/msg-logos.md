Regra nova do dono (D-859): logos, favicon e ícones devem ser SEMPRE os ORIGINAIS da Máxima. Nada de nome em texto no lugar do logo, nem de logo redesenhado.

Os arquivos originais estão nesta worktree:
- `src/assets/logo.svg` (mesmo desenho de `src/components/Logo.tsx`): logo principal horizontal "MÁXIMA AGRONEGÓCIOS", em vetor, com cores por token (--foreground, --accent, --signal); funciona no claro e no escuro. Use no menu lateral, nos cabeçalhos, no login, nas capas e nos PDFs.
- `public/SUBLOGO PNG 2.png` (igual aos ícones do PWA): selo circular. Use como ícone do app, na tela de carregamento, no menu recolhido e no avatar da organização.
- `src/assets/logo-m.png`: símbolo "M" com folha, fundo transparente. Use como favicon e em espaços pequenos.
- NÃO use `public/favicon.svg`: é o ícone roxo padrão do Vite.

Insira o arquivo original (SVG inline para o logo.svg; PNG para os outros), sem recolorir fora dos tokens nem distorcer. A seção "Marca" foi adicionada a `.orca-specs/briefing-comum.md`. Registre no seu diário onde usou cada um.
