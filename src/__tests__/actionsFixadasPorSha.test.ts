import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { problemasNoTexto, verificarRaiz } from '../../scripts/verificar-actions-fixadas.mjs';

const raiz = resolve(__dirname, '../..');
const SHA = '11d5960a326750d5838078e36cf38b85af677262';

describe('D-1004 · ENG-120 · toda action de terceiro é fixada pelo SHA', () => {
  it('aceita a action fixada pelo SHA com a tag no comentário', () => {
    expect(problemasNoTexto(`      - uses: actions/checkout@${SHA} # v4.4.0`, 'ci.yml')).toEqual([]);
  });

  it('recusa tag e ramo', () => {
    expect(problemasNoTexto('      - uses: actions/checkout@v4', 'ci.yml')).toHaveLength(1);
    expect(problemasNoTexto('      - uses: dorny/paths-filter@main', 'ci.yml')).toHaveLength(1);
  });

  it('recusa o ramo mesmo com comentário de várias palavras', () => {
    expect(problemasNoTexto('      - uses: evil/x@main # TODO fixar depois', 'ci.yml')).toHaveLength(1);
    expect(problemasNoTexto(`      - uses: actions/checkout@${SHA} # TODO fixar depois`, 'ci.yml')).toHaveLength(1);
  });

  it('lê a tag na frente do comentário de várias palavras', () => {
    expect(problemasNoTexto(`      - uses: actions/checkout@${SHA} # v4.4.0 fixar depois`, 'ci.yml')).toEqual([]);
  });

  it('recusa a forma de fluxo sem SHA', () => {
    expect(problemasNoTexto('      - {uses: evil/x@main}', 'ci.yml')).toHaveLength(1);
  });

  it('aceita a forma de fluxo fixada pelo SHA com a tag', () => {
    expect(problemasNoTexto(`      - {uses: actions/checkout@${SHA}} # v4.4.0`, 'ci.yml')).toEqual([]);
  });

  it('recusa a linha com uses: que não é interpretada', () => {
    expect(problemasNoTexto('      - uses: evil/x@main, with: { fetch-depth: 0 }', 'ci.yml')).toHaveLength(1);
  });

  it('recusa uses com espaço antes dos dois-pontos', () => {
    expect(problemasNoTexto(`      - uses : actions/checkout@${SHA} # v4.4.0`, 'ci.yml')).toHaveLength(1);
  });

  it('recusa a chave uses entre aspas', () => {
    expect(problemasNoTexto(`      - "uses": actions/checkout@${SHA} # v4.4.0`, 'ci.yml')).toHaveLength(1);
  });

  it('recusa SHA sem a tag legível, para a revisão saber a versão', () => {
    expect(problemasNoTexto(`      - uses: actions/checkout@${SHA}`, 'ci.yml')).toHaveLength(1);
  });

  it('aceita a action local e a imagem com digest', () => {
    expect(problemasNoTexto('      - uses: ./.github/actions/preparo', 'ci.yml')).toEqual([]);
    expect(problemasNoTexto(`      - uses: docker://alpine@sha256:${'a'.repeat(64)}`, 'ci.yml')).toEqual([]);
  });

  it('aceita a action fixada dentro da action composta', () => {
    expect(problemasNoTexto(`    - uses: pnpm/action-setup@${SHA} # v4.4.0`, 'action.yml')).toEqual([]);
  });

  it('o repositório inteiro está fixado', () => {
    expect(verificarRaiz(raiz)).toEqual([]);
  });
});
