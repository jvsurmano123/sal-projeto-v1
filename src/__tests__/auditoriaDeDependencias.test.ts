import { describe, expect, it } from 'vitest';
import { advisoriesBloqueantes, erroDaAuditoria, excecoesSemUso, excecoesDoTexto } from '../../scripts/auditar-dependencias.mjs';

const EXCECOES = excecoesDoTexto(
  JSON.stringify({
    excecoes: [{ pacote: 'xmldom', advisories: ['GHSA-crh6-fp67-6883'], motivo: 'transitiva do app legado' }],
  }),
);

function advisory(modulo: string, severidade: string, ghsa: string) {
  return {
    module_name: modulo,
    severity: severidade,
    github_advisory_id: ghsa,
    findings: [{ paths: [`.>${modulo}`] }],
  };
}

function relatorio(...advisories: ReadonlyArray<ReturnType<typeof advisory>>) {
  return { advisories: Object.fromEntries(advisories.map((item, indice) => [String(indice), item])) };
}

describe('ENG-208 · auditoria de produção bloqueia alta e crítica fora das exceções', () => {
  it('não bloqueia baixa e moderada', () => {
    expect(advisoriesBloqueantes(relatorio(advisory('a', 'low', 'GHSA-1'), advisory('b', 'moderate', 'GHSA-2')), [])).toEqual(
      [],
    );
  });

  it('bloqueia alta e crítica sem exceção', () => {
    const bloqueantes = advisoriesBloqueantes(
      relatorio(advisory('vite', 'high', 'GHSA-3'), advisory('ws', 'critical', 'GHSA-4')),
      [],
    );
    expect(bloqueantes.map((bloqueante) => `${bloqueante.pacote}:${bloqueante.severidade}`)).toEqual([
      'vite:high',
      'ws:critical',
    ]);
  });

  it('libera só o advisory listado, não o pacote inteiro', () => {
    const relatorioComDois = relatorio(advisory('xmldom', 'critical', 'GHSA-crh6-fp67-6883'), advisory('xmldom', 'high', 'GHSA-novo'));
    const bloqueantes = advisoriesBloqueantes(relatorioComDois, EXCECOES);
    expect(bloqueantes.map((bloqueante) => bloqueante.id)).toEqual(['GHSA-novo']);
  });

  it('avisa quando uma exceção não corresponde mais a nenhum advisory', () => {
    expect(excecoesSemUso(relatorio(), EXCECOES)).toEqual(['xmldom:GHSA-crh6-fp67-6883']);
  });

  it('aceita relatório sem advisories', () => {
    expect(advisoriesBloqueantes({ actions: [], advisories: {} }, EXCECOES)).toEqual([]);
  });
});

describe('ENG-208 · auditoria falha fechada quando o pnpm audit não responde', () => {
  it('recusa a saída com erro do registry', () => {
    expect(erroDaAuditoria({ error: { code: 'ECONNREFUSED' } })).toContain('ECONNREFUSED');
  });

  it('recusa a saída sem o objeto de advisories', () => {
    expect(erroDaAuditoria({ actions: [] })).toBeDefined();
    expect(erroDaAuditoria({ advisories: [] })).toBeDefined();
    expect(erroDaAuditoria(null)).toBeDefined();
  });

  it('aceita a saída normal', () => {
    expect(erroDaAuditoria({ actions: [], advisories: {} })).toBeUndefined();
  });
});
