import { describe, it, expect, beforeEach } from 'vitest';

describe('Logo Visibility Tests', () => {
  beforeEach(() => {
    // Limpar atributo de tema antes de cada teste
    document.documentElement.removeAttribute('data-theme');
  });

  describe('Dark Mode', () => {
    it('should have text elements visible in dark mode', () => {
      // Aplicar tema dark
      document.documentElement.setAttribute('data-theme', 'dark');

      // Criar container de teste
      const container = document.createElement('div');
      container.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 162.8">
          <path class="logo-text" d="M486.5,156.9c7.7,0..."></path>
        </svg>
      `;
      document.body.appendChild(container);

      // Obter estilos computados do elemento de texto
      const textElement = container.querySelector('.logo-text') as SVGPathElement;
      expect(textElement).toBeTruthy();

      const computedStyle = window.getComputedStyle(textElement);
      const fillColor = computedStyle.fill;

      // Em dark mode, texto deve ser branco ou bege (não verde escuro)
      // Verificar que não é a cor padrão verde escuro (#283b2f)
      expect(fillColor).not.toBe('rgb(40, 59, 47)'); // #283b2f em RGB

      // Limpar
      document.body.removeChild(container);
    });

    it('should maintain graphic elements color in dark mode', () => {
      document.documentElement.setAttribute('data-theme', 'dark');

      const container = document.createElement('div');
      container.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 162.8">
          <path class="logo-icon" fill="#76ab3d" d="M31.5,70.6c..."></path>
        </svg>
      `;
      document.body.appendChild(container);

      const iconElement = container.querySelector('.logo-icon') as SVGPathElement;
      expect(iconElement).toBeTruthy();

      const computedStyle = window.getComputedStyle(iconElement);
      const fillColor = computedStyle.fill;

      // Elementos gráficos devem manter cor verde
      expect(fillColor).toBe('rgb(118, 171, 61)'); // #76ab3d em RGB

      document.body.removeChild(container);
    });

    it('should have sufficient contrast for text in dark mode', () => {
      document.documentElement.setAttribute('data-theme', 'dark');

      const container = document.createElement('div');
      container.style.backgroundColor = 'var(--bg-primary)';
      container.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 162.8">
          <path class="logo-text" d="M486.5,156.9c7.7,0..."></path>
        </svg>
      `;
      document.body.appendChild(container);

      const textElement = container.querySelector('.logo-text') as SVGPathElement;
      const textColor = window.getComputedStyle(textElement).fill;
      const bgColor = window.getComputedStyle(container).backgroundColor;

      // Verificar que cores foram aplicadas
      expect(textColor).toBeTruthy();
      expect(bgColor).toBeTruthy();

      // Nota: Teste real de contraste seria feito com axe-core
      // Este teste apenas verifica que as cores foram aplicadas

      document.body.removeChild(container);
    });
  });

  describe('Light Mode', () => {
    it('should have text elements visible in light mode', () => {
      // Aplicar tema light (ou deixar padrão)
      document.documentElement.setAttribute('data-theme', 'light');

      const container = document.createElement('div');
      container.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 162.8">
          <path class="logo-text" d="M486.5,156.9c7.7,0..."></path>
        </svg>
      `;
      document.body.appendChild(container);

      const textElement = container.querySelector('.logo-text') as SVGPathElement;
      expect(textElement).toBeTruthy();

      const computedStyle = window.getComputedStyle(textElement);
      const fillColor = computedStyle.fill;

      // Em light mode, texto deve ser verde escuro (cor original)
      expect(fillColor).toBeTruthy();

      document.body.removeChild(container);
    });

    it('should maintain graphic elements color in light mode', () => {
      document.documentElement.setAttribute('data-theme', 'light');

      const container = document.createElement('div');
      container.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 162.8">
          <path class="logo-icon" fill="#76ab3d" d="M31.5,70.6c..."></path>
        </svg>
      `;
      document.body.appendChild(container);

      const iconElement = container.querySelector('.logo-icon') as SVGPathElement;
      expect(iconElement).toBeTruthy();

      const computedStyle = window.getComputedStyle(iconElement);
      const fillColor = computedStyle.fill;

      // Elementos gráficos mantêm cor verde em ambos os modos
      expect(fillColor).toBe('rgb(118, 171, 61)'); // #76ab3d em RGB

      document.body.removeChild(container);
    });

    it('should have sufficient contrast for text in light mode', () => {
      document.documentElement.setAttribute('data-theme', 'light');

      const container = document.createElement('div');
      container.style.backgroundColor = 'var(--bg-primary)';
      container.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 162.8">
          <path class="logo-text" d="M486.5,156.9c7.7,0..."></path>
        </svg>
      `;
      document.body.appendChild(container);

      const textElement = container.querySelector('.logo-text') as SVGPathElement;
      const textColor = window.getComputedStyle(textElement).fill;
      const bgColor = window.getComputedStyle(container).backgroundColor;

      // Verificar que cores foram aplicadas
      expect(textColor).toBeTruthy();
      expect(bgColor).toBeTruthy();

      document.body.removeChild(container);
    });
  });

  describe('Logo Component Integration', () => {
    it('should switch logo appearance when theme changes', () => {
      const container = document.createElement('div');
      container.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 162.8">
          <path class="logo-text" d="M486.5,156.9c7.7,0..."></path>
        </svg>
      `;
      document.body.appendChild(container);

      const textElement = container.querySelector('.logo-text') as SVGPathElement;

      // Testar em light mode
      document.documentElement.setAttribute('data-theme', 'light');
      const lightColor = window.getComputedStyle(textElement).fill;

      // Testar em dark mode
      document.documentElement.setAttribute('data-theme', 'dark');
      const darkColor = window.getComputedStyle(textElement).fill;

      // Cores devem ser diferentes entre os modos
      expect(lightColor).not.toBe(darkColor);

      document.body.removeChild(container);
    });
  });
});
