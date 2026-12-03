import { describe, expect, it } from 'vitest';
import { SEM_PLANO } from '../nutricao/instrucaoDeCocho.ts';
import { SEM_PESO_DO_SACO, criarSacos, type Sacos } from '../nutricao/sacos.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { rotaDoRetiro, situacaoDoCocho, type CochoDoDia, type LancamentoDoDia } from './rotaDoDia.ts';

function sacos(quantidade: number): Sacos {
  const criados = criarSacos(quantidade);
  if (!criados.ok) throw new ErroInterno(`sacos de teste inválidos: ${String(quantidade)}`);
  return criados.valor;
}

function cocho(numero: number, instrucao: CochoDoDia['instrucao'], situacao: CochoDoDia['situacao']): CochoDoDia {
  return { cochoId: `cocho-${String(numero)}`, nome: `Cocho ${String(numero)}`, ordem: numero, instrucao, situacao };
}

const NOVE_COCHOS: ReadonlyArray<CochoDoDia> = [
  cocho(9, sacos(8), 'falta'),
  cocho(1, sacos(9), 'enviado'),
  cocho(2, sacos(8), 'enviado'),
  cocho(3, sacos(9), 'enviado'),
  cocho(4, sacos(8), 'enviado'),
  cocho(5, sacos(8), 'no_aparelho'),
  cocho(6, sacos(8), 'no_aparelho'),
  cocho(7, sacos(8), 'no_aparelho'),
  cocho(8, sacos(8), 'falta'),
];

describe('T-512 · D-855 · rota do dia por retiro', () => {
  it('9 cochos: 4 feitos, 3 no aparelho e 2 faltam, com 74 sacos de instrução no retiro', () => {
    const rota = rotaDoRetiro('retiro-sede', NOVE_COCHOS);

    expect(rota).toMatchObject({
      retiroId: 'retiro-sede',
      total: 9,
      feitos: 4,
      noAparelho: 3,
      faltam: 2,
      sacosDaInstrucao: 74,
      cochosSemInstrucao: 0,
    });
  });

  it('os cochos seguem a ordem da rota do retiro', () => {
    const rota = rotaDoRetiro('retiro-sede', NOVE_COCHOS);

    expect(rota.cochos.map(({ ordem }) => ordem)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('D-305 · cocho sem plano ou sem peso do saco não soma sacos e é contado à parte', () => {
    const rota = rotaDoRetiro('retiro-sede', [
      cocho(1, sacos(9), 'falta'),
      cocho(2, SEM_PLANO, 'falta'),
      cocho(3, SEM_PESO_DO_SACO, 'falta'),
    ]);

    expect(rota.sacosDaInstrucao).toBe(9);
    expect(rota.cochosSemInstrucao).toBe(2);
    expect(rota.faltam).toBe(3);
  });

  it('retiro sem cocho tem a rota vazia e zerada', () => {
    expect(rotaDoRetiro('retiro-vazio', [])).toEqual({
      retiroId: 'retiro-vazio',
      cochos: [],
      total: 0,
      feitos: 0,
      noAparelho: 0,
      faltam: 0,
      sacosDaInstrucao: 0,
      cochosSemInstrucao: 0,
    });
  });
});

describe('T-512 · D-733 · situação do cocho no dia pelos lançamentos', () => {
  const lancamentos: ReadonlyArray<LancamentoDoDia> = [
    { cochoId: 'cocho-1', envio: 'no_aparelho' },
    { cochoId: 'cocho-1', envio: 'enviado' },
    { cochoId: 'cocho-2', envio: 'no_aparelho' },
  ];

  it('com um lançamento enviado o cocho está feito', () => {
    expect(situacaoDoCocho('cocho-1', lancamentos)).toBe('enviado');
  });

  it('só com lançamento guardado no aparelho o cocho está no aparelho', () => {
    expect(situacaoDoCocho('cocho-2', lancamentos)).toBe('no_aparelho');
  });

  it('sem lançamento no dia o cocho falta', () => {
    expect(situacaoDoCocho('cocho-3', lancamentos)).toBe('falta');
  });
});
