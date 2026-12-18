import assert from 'node:assert/strict';
import { comporLeiturasDoAgente } from '../_compartilhado/composicao.ts';
import { montarCatalogo } from './catalogo.ts';
import { FUNCOES_DO_MCP } from './funcoesDoMcp.ts';

const FERRAMENTAS_COMUNS = 3;

Deno.test('ADR 0011 · o catálogo real do MCP monta toda ferramenta com o ambiente do servidor', () => {
  const catalogo = montarCatalogo({ leituras: comporLeiturasDoAgente(), funcoes: FUNCOES_DO_MCP });
  assert.equal(catalogo.length, FUNCOES_DO_MCP.length + FERRAMENTAS_COMUNS);
  for (const ferramenta of catalogo) {
    assert.ok(/^[a-z][a-z0-9_]{2,63}$/.test(ferramenta.nome), ferramenta.nome);
    assert.ok(ferramenta.descricao.length > 0, ferramenta.nome);
    const serializado: unknown = JSON.parse(JSON.stringify(ferramenta.esquemaJson));
    assert.equal(Reflect.get(Object(serializado), 'type'), 'object', ferramenta.nome);
  }
});
