import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = resolve(__dirname, '../..');
const PASTAS = ['apps/central/src', 'supabase/functions'];
const ORDEM_POR_NUMERO = /\.from\('padrao_versao'\)[\s\S]{0,600}?\.order\('numero'/g;

const EXCECOES: Readonly<Record<string, string>> = {
  'apps/central/src/plataforma/supabase/nucleo/repositorioDasForrageiras.ts':
    'lista todas as versões para o editor publicar a próxima; não aplica o padrão',
  'apps/central/src/plataforma/supabase/nucleo/repositorioDoPadraoDeManejo.ts':
    'lista todas as versões para o editor e o histórico; não aplica o padrão',
  'apps/central/src/plataforma/supabase/padroesDocumentaisSupabase.ts':
    'abre uma versão específica para edição e histórico; não escolhe a vigente',
  'supabase/functions/_compartilhado/adaptadores/repositorioDasForrageirasSupabase.ts':
    'lista todas as versões para o editor publicar a próxima; não aplica o padrão',
  'supabase/functions/_compartilhado/adaptadores/repositorioDoPadraoDeManejoSupabase.ts':
    'lista todas as versões para o editor e o histórico; não aplica o padrão',
  'supabase/functions/_compartilhado/adaptadores/repositorioDosPadroesDocumentaisSupabase.ts':
    'abre uma versão específica para edição e histórico; não escolhe a vigente',
  'supabase/functions/_compartilhado/adaptadores/ajustesDoD2Contrato.ts':
    'fixture do contrato D2: só prepara o teste (registra ajuste e cria versão não vigente), não lê o padrão para decidir nada',
};

function arquivosDeCodigo(pasta: string): ReadonlyArray<string> {
  const absoluta = join(RAIZ, pasta);
  return readdirSync(absoluta, { recursive: true })
    .map((entrada) => String(entrada))
    .filter((entrada) => (entrada.endsWith('.ts') || entrada.endsWith('.tsx')) && !entrada.includes('.test.'))
    .map((entrada) => join(pasta, entrada));
}

function violacoes(): ReadonlyArray<string> {
  const achados: string[] = [];
  for (const pasta of PASTAS) {
    for (const arquivo of arquivosDeCodigo(pasta)) {
      if (EXCECOES[arquivo] !== undefined) continue;
      const conteudo = readFileSync(join(RAIZ, arquivo), 'utf8');
      if (ORDEM_POR_NUMERO.test(conteudo)) achados.push(arquivo);
      ORDEM_POR_NUMERO.lastIndex = 0;
    }
  }
  return achados;
}

describe('D-047 · leitor de padrão usa a versão vigente, não a última publicada', () => {
  it('nenhum leitor escolhe a versão por .order(numero) fora da exceção declarada', () => {
    const achados = violacoes();
    expect(
      achados,
      `Use .from('padrao_versao_vigente') para aplicar o padrão (D-047). Fora da vigente: ${achados.join(', ')}`,
    ).toEqual([]);
  });

  it('cada exceção está declarada com motivo e ainda tem o padrão que ela justifica', () => {
    for (const [arquivo, motivo] of Object.entries(EXCECOES)) {
      expect(motivo.trim().length, `a exceção ${arquivo} precisa de motivo`).toBeGreaterThan(0);
      const conteudo = readFileSync(join(RAIZ, arquivo), 'utf8');
      expect(ORDEM_POR_NUMERO.test(conteudo), `${arquivo} não tem mais o padrão da exceção`).toBe(true);
      ORDEM_POR_NUMERO.lastIndex = 0;
    }
  });

  it('o teste enxerga os dois lados (app e Edge Functions)', () => {
    const caminhos = [...arquivosDeCodigo('apps/central/src'), ...arquivosDeCodigo('supabase/functions')];
    expect(caminhos.some((caminho) => caminho.startsWith('apps/central/src/'))).toBe(true);
    expect(caminhos.some((caminho) => caminho.startsWith('supabase/functions/'))).toBe(true);
  });
});
