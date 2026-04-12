// tests/e2e/theme-switching.spec.ts

import { test, expect } from '@playwright/test';

/**
 * T031 e T032: Testes E2E de alternância de tema
 *
 * Verifica o comportamento completo do sistema de temas:
 * - Toggle funciona na interface
 * - Tema persiste após reload
 * - Transições são suaves
 * - Todos os componentes respondem ao tema
 */

test.describe('Theme Switching E2E', () => {
  test.beforeEach(async ({ page }) => {
    // Limpar localStorage antes de cada teste
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('T031: deve alternar tema ao clicar no toggle', async ({ page }) => {
    await page.goto('/');

    // Aguardar carregamento
    await page.waitForLoadState('networkidle');

    // Verificar tema inicial (light)
    const initialTheme = await page.getAttribute('html', 'data-theme');
    expect(initialTheme).toBe('light');

    // Localizar e clicar no botão de toggle
    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();
    await toggleButton.click();

    // Aguardar transição (250ms)
    await page.waitForTimeout(300);

    // Verificar que mudou para dark
    const newTheme = await page.getAttribute('html', 'data-theme');
    expect(newTheme).toBe('dark');

    // Clicar novamente para voltar ao light
    await toggleButton.click();
    await page.waitForTimeout(300);

    const finalTheme = await page.getAttribute('html', 'data-theme');
    expect(finalTheme).toBe('light');
  });

  test('T032: tema deve persistir após reload da página', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Alternar para dark mode
    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();
    await toggleButton.click();
    await page.waitForTimeout(300);

    // Verificar que está em dark
    let theme = await page.getAttribute('html', 'data-theme');
    expect(theme).toBe('dark');

    // Recarregar página
    await page.reload();
    await page.waitForLoadState('networkidle');

    // Verificar que ainda está em dark
    theme = await page.getAttribute('html', 'data-theme');
    expect(theme).toBe('dark');
  });

  test('T031: transição deve ser suave (sem flash)', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Capturar cor de fundo antes
    const bgBefore = await page.evaluate(() => {
      return window.getComputedStyle(document.body).backgroundColor;
    });

    // Alternar tema
    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();
    await toggleButton.click();

    // Aguardar um pouco (mas não a transição completa)
    await page.waitForTimeout(100);

    // Verificar que a transição está em andamento
    const bgDuring = await page.evaluate(() => {
      return window.getComputedStyle(document.body).backgroundColor;
    });

    // Cores devem ser diferentes (transição iniciou)
    expect(bgBefore).not.toBe(bgDuring);

    // Aguardar transição completa
    await page.waitForTimeout(200);

    // Verificar que chegou ao estado final
    const theme = await page.getAttribute('html', 'data-theme');
    expect(theme).toBe('dark');
  });

  test('T031: todos os componentes devem responder ao tema', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Alternar para dark mode
    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();
    await toggleButton.click();
    await page.waitForTimeout(300);

    // Verificar que variáveis CSS foram aplicadas
    const cssVars = await page.evaluate(() => {
      const styles = window.getComputedStyle(document.documentElement);
      return {
        bgPrimary: styles.getPropertyValue('--main-bg').trim(),
        textPrimary: styles.getPropertyValue('--text-primary').trim(),
      };
    });

    // Em dark mode, cores devem ser escuras
    expect(cssVars.bgPrimary).toBeTruthy();
    expect(cssVars.textPrimary).toBeTruthy();
  });

  test('T032: preferência manual deve sobrescrever preferência do sistema', async ({ page, context }) => {
    // Configurar preferência do sistema como light
    await context.emulateMedia({ colorScheme: 'light' });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Verificar que iniciou em light (preferência do sistema)
    let theme = await page.getAttribute('html', 'data-theme');
    expect(theme).toBe('light');

    // Alternar manualmente para dark
    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();
    await toggleButton.click();
    await page.waitForTimeout(300);

    theme = await page.getAttribute('html', 'data-theme');
    expect(theme).toBe('dark');

    // Mudar preferência do sistema para dark
    await context.emulateMedia({ colorScheme: 'dark' });
    await page.waitForTimeout(500);

    // Tema deve permanecer dark (preferência manual tem prioridade)
    theme = await page.getAttribute('html', 'data-theme');
    expect(theme).toBe('dark');
  });

  test('T031: toggle deve ser acessível via teclado', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Localizar toggle
    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();

    // Focar no botão via Tab
    await toggleButton.focus();

    // Verificar que está focado
    const isFocused = await toggleButton.evaluate((el) => el === document.activeElement);
    expect(isFocused).toBe(true);

    // Pressionar Enter para alternar
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);

    // Verificar que tema mudou
    const theme = await page.getAttribute('html', 'data-theme');
    expect(theme).toBe('dark');
  });

  test('T032: localStorage deve conter estrutura correta', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Alternar tema
    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();
    await toggleButton.click();
    await page.waitForTimeout(300);

    // Verificar estrutura em localStorage
    const stored = await page.evaluate(() => {
      const item = localStorage.getItem('theme-preference');
      return item ? JSON.parse(item) : null;
    });

    expect(stored).not.toBeNull();
    expect(stored).toHaveProperty('theme', 'dark');
    expect(stored).toHaveProperty('source', 'manual');
    expect(stored).toHaveProperty('timestamp');
    expect(typeof stored.timestamp).toBe('number');
  });

  test('T031: múltiplos toggles rápidos devem funcionar corretamente', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();

    // Clicar 5 vezes rapidamente
    for (let i = 0; i < 5; i++) {
      await toggleButton.click();
      await page.waitForTimeout(50); // Pequeno delay entre cliques
    }

    // Aguardar transição final
    await page.waitForTimeout(300);

    // Deve terminar em dark (5 toggles: light -> dark -> light -> dark -> light -> dark)
    const theme = await page.getAttribute('html', 'data-theme');
    expect(theme).toBe('dark');
  });
});

test.describe('Theme Switching - Navegação entre páginas', () => {
  test('T032: tema deve persistir ao navegar entre páginas', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Alternar para dark
    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();
    await toggleButton.click();
    await page.waitForTimeout(300);

    // Verificar dark mode
    let theme = await page.getAttribute('html', 'data-theme');
    expect(theme).toBe('dark');

    // Navegar para outra página (se houver navegação)
    const navLinks = page.locator('nav a');
    const linkCount = await navLinks.count();

    if (linkCount > 0) {
      await navLinks.first().click();
      await page.waitForLoadState('networkidle');

      // Tema deve permanecer dark
      theme = await page.getAttribute('html', 'data-theme');
      expect(theme).toBe('dark');
    }
  });
});

test.describe('Theme Switching - Acessibilidade', () => {
  test('T031: deve respeitar prefers-reduced-motion', async ({ page, context }) => {
    // Configurar preferência de movimento reduzido
    await context.emulateMedia({ reducedMotion: 'reduce' });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Verificar que transições estão desabilitadas
    const hasTransition = await page.evaluate(() => {
      const styles = window.getComputedStyle(document.body);
      return styles.transition !== 'none';
    });

    // Com prefers-reduced-motion, transições devem estar desabilitadas
    expect(hasTransition).toBe(false);
  });

  test('T031: botão de toggle deve ter aria-label descritivo', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const toggleButton = page.locator('button[aria-label*="Alternar"]').first();
    const ariaLabel = await toggleButton.getAttribute('aria-label');

    expect(ariaLabel).toBeTruthy();
    expect(ariaLabel).toMatch(/modo/i);
  });
});
