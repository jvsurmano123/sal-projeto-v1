import { describe, expect, it } from 'vitest';
import { SEM_PLANO } from '../nutricao/instrucaoDeCocho.ts';
import { SEM_PESO_DO_SACO, criarSacos, type Sacos } from '../nutricao/sacos.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { criarDetalhesDoCocho, diferencaDaInstrucao } from './detalhesDoCocho.ts';

function sacos(quantidade: number): Sacos {
  const criados = criarSacos(quantidade);
  if (!criados.ok) throw new ErroInterno(`sacos de teste inválidos: ${String(quantidade)}`);
  return criados.valor;
}

describe('D-871 · problema no cocho é opcional', () => {
  it('lançamento sem problema, sem observação e sem ponto GPS é válido', () => {
    expect(criarDetalhesDoCocho({})).toEqual({ ok: true, valor: { problemas: [], observacao: null, local: null } });
  });

  it('cocho ruim e reservatório (tinha antes e colocou) entram como problema reportado', () => {
    const detalhes = criarDetalhesDoCocho({
      problemas: [{ tipo: 'cocho_ruim' }, { tipo: 'reservatorio', sacosAntes: 2, sacosColocados: 3 }],
    });

    expect(detalhes.ok && detalhes.valor.problemas).toEqual([
      { tipo: 'cocho_ruim' },
      { tipo: 'reservatorio', sacosAntes: 2, sacosColocados: 3 },
    ]);
  });

  it('reservatório com sacos negativos ou quebrados é recusado', () => {
    expect(criarDetalhesDoCocho({ problemas: [{ tipo: 'reservatorio', sacosAntes: -1, sacosColocados: 2 }] })).toEqual({
      ok: false,
      erro: { codigo: 'sacos_do_reservatorio_invalidos', informado: -1 },
    });
    expect(criarDetalhesDoCocho({ problemas: [{ tipo: 'reservatorio', sacosAntes: 1, sacosColocados: 1.5 }] })).toEqual(
      { ok: false, erro: { codigo: 'sacos_do_reservatorio_invalidos', informado: 1.5 } },
    );
  });

  it('o mesmo problema reportado duas vezes é recusado', () => {
    expect(criarDetalhesDoCocho({ problemas: [{ tipo: 'cocho_ruim' }, { tipo: 'cocho_ruim' }] })).toEqual({
      ok: false,
      erro: { codigo: 'problema_repetido', tipo: 'cocho_ruim' },
    });
  });

  it('observação em branco vira sem observação e a escrita perde os espaços das pontas', () => {
    expect(criarDetalhesDoCocho({ observacao: '   ' })).toMatchObject({ ok: true, valor: { observacao: null } });
    expect(criarDetalhesDoCocho({ observacao: '  cocho com água  ' })).toMatchObject({
      ok: true,
      valor: { observacao: 'cocho com água' },
    });
  });

  it('observação acima de 500 letras é recusada', () => {
    expect(criarDetalhesDoCocho({ observacao: 'a'.repeat(501) })).toEqual({
      ok: false,
      erro: { codigo: 'observacao_longa_demais', maximo: 500 },
    });
  });

  it('ponto GPS opcional com latitude, longitude e precisão válidas', () => {
    const local = { latitude: -15.6, longitude: -56.1, precisaoEmMetros: 8 };

    expect(criarDetalhesDoCocho({ local })).toMatchObject({ ok: true, valor: { local } });
  });

  it('ponto GPS fora do globo ou com precisão não positiva é recusado', () => {
    expect(criarDetalhesDoCocho({ local: { latitude: 91, longitude: 0, precisaoEmMetros: 5 } })).toEqual({
      ok: false,
      erro: { codigo: 'ponto_gps_invalido' },
    });
    expect(criarDetalhesDoCocho({ local: { latitude: 0, longitude: -181, precisaoEmMetros: 5 } })).toEqual({
      ok: false,
      erro: { codigo: 'ponto_gps_invalido' },
    });
    expect(criarDetalhesDoCocho({ local: { latitude: 0, longitude: 0, precisaoEmMetros: 0 } })).toEqual({
      ok: false,
      erro: { codigo: 'ponto_gps_invalido' },
    });
  });
});

describe('D-306 · D-871 · a diferença da instrução não tem motivo e não depende do problema no cocho', () => {
  it('lançou 7 com instrução de 9: diferença de −2 sacos, só o número', () => {
    expect(diferencaDaInstrucao(sacos(7), sacos(9))).toEqual({ tipo: 'diferenca', sacos: -2 });
  });

  it('sem plano ou sem peso do saco não há instrução para comparar', () => {
    expect(diferencaDaInstrucao(sacos(7), SEM_PLANO)).toEqual({ tipo: 'sem_instrucao' });
    expect(diferencaDaInstrucao(sacos(7), SEM_PESO_DO_SACO)).toEqual({ tipo: 'sem_instrucao' });
  });
});
