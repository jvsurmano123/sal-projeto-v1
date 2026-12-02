import { describe, expect, it } from 'vitest';
import { MATRIZ_PADRAO_DE_PERMISSOES } from '../autorizacao/matrizDePermissoes.ts';

function quemPode(linha: Readonly<Record<string, string>>): ReadonlyArray<string> {
  return Object.entries(linha)
    .filter(([, permissao]) => permissao === 'pode')
    .map(([papel]) => papel)
    .sort();
}

describe('D-710 · T-513 · ENG-222 · permissões da distribuição na matriz única', () => {
  it('lançamento retroativo (modo correção): só o admin', () => {
    expect(quemPode(MATRIZ_PADRAO_DE_PERMISSOES.lancar_distribuicao_retroativa)).toEqual(['admin']);
  });

  it('T-284 · D-821 · configurar o cocho do lote: admin, gerente e os dois consultores', () => {
    expect(quemPode(MATRIZ_PADRAO_DE_PERMISSOES.configurar_cocho)).toEqual([
      'admin',
      'consultor_responsavel',
      'consultor_secundario',
      'gerente',
    ]);
  });

  it('nenhum papel tem permissão parcial nas duas linhas novas', () => {
    const permissoes = [
      ...Object.values(MATRIZ_PADRAO_DE_PERMISSOES.lancar_distribuicao_retroativa),
      ...Object.values(MATRIZ_PADRAO_DE_PERMISSOES.configurar_cocho),
    ];
    expect(new Set(permissoes)).toEqual(new Set(['pode', 'nao_pode']));
  });
});
