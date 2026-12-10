import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { TIPOS_DE_PADRAO_DE_TABELA } from '@central/contratos';
import { describe, expect, it } from 'vitest';
import { CATALOGO_DOS_PADROES, motivoDoPadraoSemEfeito } from './catalogoDosPadroes.ts';

const PASTA_DAS_MIGRATIONS = resolve(__dirname, '../../../../../../supabase/migrations');

function tiposDoBanco(): ReadonlyArray<string> {
  const arquivos = readdirSync(PASTA_DAS_MIGRATIONS)
    .filter((arquivo) => arquivo.endsWith('.sql'))
    .sort();
  const comOTipo = arquivos.filter((arquivo) =>
    readFileSync(join(PASTA_DAS_MIGRATIONS, arquivo), 'utf8').includes('padrao_versao_tipo_ck'),
  );
  const ultimo = comOTipo.at(-1);
  if (ultimo === undefined) throw new Error('Nenhuma migration define padrao_versao_tipo_ck.');
  const sql = readFileSync(join(PASTA_DAS_MIGRATIONS, ultimo), 'utf8');
  const trecho = /padrao_versao_tipo_ck\s+CHECK\s*\(\s*tipo\s+IN\s*\(([^)]*)\)/s.exec(sql);
  if (trecho === null) throw new Error('A lista de tipos de padrao_versao não foi encontrada.');
  return [...(trecho[1] ?? '').matchAll(/'([a-z_]+)'/g)].map((parte) => parte[1] ?? '');
}

const TIPOS_DO_BANCO = tiposDoBanco();
const TIPOS_PUBLICAVEIS = [...new Set([...TIPOS_DO_BANCO, ...TIPOS_DE_PADRAO_DE_TABELA])].sort();

describe('D-963 · todo padrão publicável tem leitor declarado ou fica Indisponível', () => {
  it('o catálogo cobre exatamente os tipos publicáveis da fonte real (padrao_versao e contratos)', () => {
    expect(CATALOGO_DOS_PADROES.map((item) => item.tipo).sort()).toEqual(TIPOS_PUBLICAVEIS);
  });

  it('todo padrão sem leitor tem motivo e consumidor previsto ou "a confirmar"', () => {
    const semLeitor = CATALOGO_DOS_PADROES.filter((item) => item.leitor === null);
    expect(semLeitor.length).toBeGreaterThan(0);
    for (const item of semLeitor) {
      expect(motivoDoPadraoSemEfeito(item.tipo)).toMatch(/Consumidor previsto: .+\.|consumidor está a confirmar\./);
    }
  });

  it('todo padrão com leitor declara quem lê', () => {
    for (const item of CATALOGO_DOS_PADROES.filter((candidato) => candidato.leitor !== null)) {
      expect(item.leitor?.trim()).not.toBe('');
    }
  });

  it('os tipos que a Edge publica por tabela estão no catálogo', () => {
    for (const tipo of TIPOS_DE_PADRAO_DE_TABELA) {
      expect(CATALOGO_DOS_PADROES.some((item) => item.tipo === tipo)).toBe(true);
    }
  });
});
