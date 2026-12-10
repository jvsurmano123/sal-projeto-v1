import { expect, test } from '@playwright/test';
import { esperarDadosProntos } from './conferirCaminho.ts';

const TELA_LENTA = `<!doctype html><html lang="pt-BR"><body><main><h1>Tela lenta</h1><div id="alvo"></div>
<script>
  setTimeout(() => {
    const alvo = document.getElementById('alvo');
    if (alvo !== null) {
      alvo.innerHTML = '<table><tbody><tr><td>1</td></tr></tbody></table><p>Dados de exemplo</p>';
    }
  }, 600);
</script></main></body></html>`;

const TELA_QUE_NUNCA_CHEGA = `<!doctype html><html lang="pt-BR"><body><main><h1>Tela parada</h1></main></body></html>`;

test('A6.2.1 · a espera só confere depois do conteúdo final, mesmo sem aria-busy', async ({ browser }) => {
  const pagina = await browser.newPage();
  await pagina.setContent(TELA_LENTA);
  await expect(pagina.getByText('Dados de exemplo')).toHaveCount(0);

  await esperarDadosProntos(pagina);

  await expect(pagina.getByText('Dados de exemplo')).toHaveCount(1);
  await pagina.close();
});

test('A6.2.1 · a tela que nunca mostra conteúdo final falha no teto de tempo', async ({ browser }) => {
  const pagina = await browser.newPage();
  await pagina.setContent(TELA_QUE_NUNCA_CHEGA);

  await expect(esperarDadosProntos(pagina, 700)).rejects.toThrow(/conteúdo final|estado final|Timeout/i);

  await pagina.close();
});
