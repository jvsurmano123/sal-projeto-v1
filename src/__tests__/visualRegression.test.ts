/**
 * Testes de Regressão Visual — DESIGN.md Compliance
 * Verifica que NENHUM arquivo TSX em src/ usa:
 * - bg-[#xxx], text-[#xxx], border-[#xxx] (hex codes arbitrários)
 * - rounded-[24px], rounded-[16px], etc (raios arbitrários)
 * - font-['Inter'], font-['Newsreader'] (fontes hardcoded)
 *
 * Todos os componentes devem usar exclusivamente tokens Tailwind semânticos.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, resolve, relative } from 'path';

// ── Config ───────────────────────────────────────────────────────

const SRC_DIR = resolve(__dirname, '..');
const EXCLUDED_DIRS = ['__tests__', 'node_modules', 'dist'];

// ── Helpers ──────────────────────────────────────────────────────

function collectTsxFiles(dir: string): string[] {
  const results: string[] = [];

  try {
    const entries = readdirSync(dir);
    for (const entry of entries) {
      const fullPath = join(dir, entry);

      // Pula diretórios excluídos
      if (EXCLUDED_DIRS.includes(entry)) continue;

      try {
        const stat = statSync(fullPath);
        if (stat.isDirectory()) {
          results.push(...collectTsxFiles(fullPath));
        } else if (entry.endsWith('.tsx')) {
          results.push(fullPath);
        }
      } catch {
        // Pula arquivos/dirs inacessíveis
      }
    }
  } catch {
    // Pula dirs inacessíveis
  }

  return results;
}

function relativize(filePath: string): string {
  return relative(SRC_DIR, filePath);
}

// ── Testes ───────────────────────────────────────────────────────

describe('Regressão Visual — DESIGN.md Compliance', () => {
  const tsxFiles = collectTsxFiles(SRC_DIR);

  it('encontrou arquivos TSX para analisar', () => {
    expect(tsxFiles.length).toBeGreaterThan(0);
  });

  describe('1. NENHUM hex code arbitrário', () => {
    const hexCodePatterns: { pattern: RegExp; label: string }[] = [
      { pattern: /bg-\[#/, label: 'bg-[#xxx]' },
      { pattern: /text-\[#/, label: 'text-[#xxx]' },
      { pattern: /border-\[#/, label: 'border-[#xxx]' },
      { pattern: /from-\[#/, label: 'from-[#xxx]' },
      { pattern: /to-\[#/, label: 'to-[#xxx]' },
      { pattern: /fill-\[#/, label: 'fill-[#xxx]' },
      { pattern: /stroke-\[#/, label: 'stroke-[#xxx]' },
      { pattern: /ring-\[#/, label: 'ring-[#xxx]' },
      { pattern: /shadow-\[#/, label: 'shadow-[#xxx]' },
      { pattern: /placeholder-\[#/, label: 'placeholder-[#xxx]' },
    ];

    for (const { pattern, label } of hexCodePatterns) {
      it(`NENHUM ${label} nos arquivos TSX`, () => {
        const violations: { file: string; line: number; content: string }[] = [];

        for (const filePath of tsxFiles) {
          try {
            const content = readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');
            lines.forEach((line, index) => {
              if (pattern.test(line)) {
                violations.push({
                  file: relativize(filePath),
                  line: index + 1,
                  content: line.trim(),
                });
              }
            });
          } catch {
            // Pula arquivos inacessíveis
          }
        }

        if (violations.length > 0) {
          const report = violations
            .map((v) => `  ${v.file}:${v.line} → ${v.content}`)
            .join('\n');
          expect.fail(
            `Encontradas ${violations.length} violações de ${label}:\n${report}`
          );
        }
      });
    }
  });

  describe('2. NENHUM raio arbitrário (rounded-[Xpx])', () => {
    const radiusPattern = /rounded-\[(\d+)px\]/;

    it('NENHUM rounded-[Xpx] nos arquivos TSX', () => {
      const violations: { file: string; line: number; value: string }[] = [];

      for (const filePath of tsxFiles) {
        try {
          const content = readFileSync(filePath, 'utf-8');
          const lines = content.split('\n');
          lines.forEach((line, index) => {
            const match = line.match(radiusPattern);
            if (match) {
              // Permite rounded-[3px] (badges) — é a exceção documentada
              if (match[1] !== '3') {
                violations.push({
                  file: relativize(filePath),
                  line: index + 1,
                  value: match[0],
                });
              }
            }
          });
        } catch {
          // Pula arquivos inacessíveis
        }
      }

      if (violations.length > 0) {
        const report = violations
          .map((v) => `  ${v.file}:${v.line} → ${v.value}`)
          .join('\n');
        expect.fail(
          `Encontradas ${violations.length} violações de rounded-[Xpx] (excluindo rounded-[3px]):\n${report}`
        );
      }
    });

    it('rounded-full é permitido apenas em avatares/switches', () => {
      const roundedFullPattern = /rounded-full/;
      const violations: { file: string; line: number }[] = [];

      for (const filePath of tsxFiles) {
        try {
          const content = readFileSync(filePath, 'utf-8');
          const lines = content.split('\n');
          lines.forEach((line, index) => {
            if (roundedFullPattern.test(line)) {
              // Verifica contexto — se está em avatar ou switch
              const isAvatar =
                /Avatar|avatar/.test(line) ||
                (index > 0 && lines[index - 1] && /Avatar|avatar/.test(lines[index - 1]));
              const isSwitch =
                /Switch|switch|toggle/.test(line);
              const isGlow =
                /glow|blur|opacity-\d+/.test(line);
              const isIndicator =
                /w-2\.5 h-2\.5|w-\d h-\d/.test(line) &&
                /rounded-full/.test(line);

              if (!isAvatar && !isSwitch && !isGlow && !isIndicator) {
                violations.push({
                  file: relativize(filePath),
                  line: index + 1,
                });
              }
            }
          });
        } catch {
          // Pula arquivos inacessíveis
        }
      }

      if (violations.length > 0) {
        const report = violations
          .map((v) => `  ${v.file}:${v.line}`)
          .join('\n');
        // Isso é um warning, não uma falha — mas reportamos
        console.warn(
          `⚠️  ${violations.length} usos de rounded-full fora de avatares/switches:\n${report}`
        );
      }
    });
  });

  describe('3. NENHUMA fonte hardcoded', () => {
    const fontPatterns: { pattern: RegExp; label: string }[] = [
      { pattern: /font-\['Inter'\]/, label: "font-['Inter']" },
      { pattern: /font-\['Newsreader'\]/, label: "font-['Newsreader']" },
      { pattern: /font-\['Switzer'\]/, label: "font-['Switzer']" },
      { pattern: /fontFamily:\s*['"]Inter['"]/, label: "fontFamily: 'Inter'" },
      { pattern: /fontFamily:\s*['"]Newsreader['"]/, label: "fontFamily: 'Newsreader'" },
    ];

    for (const { pattern, label } of fontPatterns) {
      it(`NENHUM ${label} nos arquivos TSX`, () => {
        const violations: { file: string; line: number; content: string }[] = [];

        for (const filePath of tsxFiles) {
          try {
            const content = readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');
            lines.forEach((line, index) => {
              if (pattern.test(line)) {
                violations.push({
                  file: relativize(filePath),
                  line: index + 1,
                  content: line.trim(),
                });
              }
            });
          } catch {
            // Pula arquivos inacessíveis
          }
        }

        if (violations.length > 0) {
          const report = violations
            .map((v) => `  ${v.file}:${v.line} → ${v.content}`)
            .join('\n');
          expect.fail(
            `Encontradas ${violations.length} violações de ${label}:\n${report}`
          );
        }
      });
    }
  });

  describe('4. NENHUMA cor atômica do Tailwind não-semântica', () => {
    const atomicColorPattern =
      /\b(bg|text|border|ring|outline|shadow|fill|stroke)-(red|blue|green|yellow|purple|pink|indigo|gray|slate|zinc|neutral|stone|orange|amber|lime|emerald|teal|cyan|sky|violet|fuchsia|rose)-\d{2,3}\b/;

    it('NENHUMA cor atômica (ex: text-green-500) nos TSX', () => {
      const violations: { file: string; line: number; content: string }[] = [];

      for (const filePath of tsxFiles) {
        try {
          const content = readFileSync(filePath, 'utf-8');
          const lines = content.split('\n');
          lines.forEach((line, index) => {
            if (atomicColorPattern.test(line)) {
              violations.push({
                file: relativize(filePath),
                line: index + 1,
                content: line.trim(),
              });
            }
          });
        } catch {
          // Pula arquivos inacessíveis
        }
      }

      if (violations.length > 0) {
        const report = violations
          .map((v) => `  ${v.file}:${v.line} → ${v.content}`)
          .join('\n');
        expect.fail(
          `Encontradas ${violations.length} violações de cores atômicas do Tailwind:\n${report}`
        );
      }
    });
  });

  describe('5. Verificação de style={{}} com cores hardcoded', () => {
    const styleHexPatterns = [
      /style=\{\{[^}]*#/,
      /style=\{\{[^}]*backgroundColor\s*:\s*['"][^v][^a][^r]/,
    ];

    it('NENHUM style={{}} com hex code', () => {
      const violations: { file: string; line: number; content: string }[] = [];

      for (const filePath of tsxFiles) {
        try {
          const content = readFileSync(filePath, 'utf-8');
          const lines = content.split('\n');
          lines.forEach((line, index) => {
            if (/style=\{\{[^}]*#/.test(line)) {
              // Ignora comentários
              if (line.trim().startsWith('//') || line.trim().startsWith('*')) return;
              violations.push({
                file: relativize(filePath),
                line: index + 1,
                content: line.trim(),
              });
            }
          });
        } catch {
          // Pula arquivos inacessíveis
        }
      }

      if (violations.length > 0) {
        const report = violations
          .map((v) => `  ${v.file}:${v.line} → ${v.content}`)
          .join('\n');
        expect.fail(
          `Encontradas ${violations.length} violações de style={{}} com hex code:\n${report}`
        );
      }
    });
  });

  describe('6. Relatório consolidado', () => {
    it('reporta uso de tokens semânticos vs violações por arquivo', () => {
      const allHexPattern = /\[#/;
      const allRadiusPattern = /rounded-\[\d+px\]/;
      const allFontPattern = /font-\['/;
      const allAtomicPattern = /\b(bg|text|border|ring|outline|shadow|fill|stroke)-(red|blue|green|yellow|purple|pink|indigo|gray|slate|zinc|neutral|stone|orange|amber|lime|emerald|teal|cyan|sky|violet|fuchsia|rose)-\d{2,3}\b/;

      let cleanFiles = 0;
      let filesWithViolations: string[] = [];

      for (const filePath of tsxFiles) {
        try {
          const content = readFileSync(filePath, 'utf-8');
          const hasViolation =
            allHexPattern.test(content) ||
            allRadiusPattern.test(content) ||
            allFontPattern.test(content) ||
            allAtomicPattern.test(content);

          if (!hasViolation) {
            cleanFiles++;
          } else {
            filesWithViolations.push(relativize(filePath));
          }
        } catch {
          // Pula
        }
      }

      console.log(
        `\n📊 Regressão Visual: ${cleanFiles}/${tsxFiles.length} arquivos limpos` +
        (filesWithViolations.length > 0
          ? `\n⚠️  ${filesWithViolations.length} arquivos com violações:\n  ${filesWithViolations.join('\n  ')}`
          : '\n✅ Todos os arquivos passaram!')
      );

      // Este teste sempre passa — é informativo
      expect(true).toBe(true);
    });
  });
});
