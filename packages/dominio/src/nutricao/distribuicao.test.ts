import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { diaDeTeste } from '../testes/index.ts';
import { validarDistribuicao, type PedidoDeDistribuicao } from './distribuicao.ts';
import { SEM_PLANO } from './instrucaoDeCocho.ts';
import { criarSacos, type Sacos } from './sacos.ts';

function sacos(quantidade: number): Sacos {
  const resultado = criarSacos(quantidade);
  if (!resultado.ok) {
    throw new ErroInterno(`sacos inválidos: ${String(quantidade)}`);
  }
  return resultado.valor;
}

const PEDIDO: PedidoDeDistribuicao = {
  diaDoFato: diaDeTeste('2026-12-02'),
  hojeNaFazenda: diaDeTeste('2026-12-02'),
  lote: { id: 'lote-garrotes', situacao: 'ativo' },
  cochoId: 'cocho-12',
  suplemento: 'Mineral Máxima',
  sacos: sacos(4),
  sacosDaInstrucao: sacos(4),
};

describe('D-082 · D-710 · evento de distribuição validado no domínio', () => {
  it('cria o evento de distribuição com a instrução vigente e a versão do payload', () => {
    expect(validarDistribuicao(PEDIDO)).toEqual({
      ok: true,
      valor: {
        tipo: 'distribuicao',
        payloadVersao: 1,
        loteId: 'lote-garrotes',
        cochoId: 'cocho-12',
        suplemento: 'Mineral Máxima',
        sacos: 4,
        sacosDaInstrucao: 4,
      },
    });
  });

  it('distribuição em lote encerrado é recusada com lote_encerrado (D-828)', () => {
    expect(validarDistribuicao({ ...PEDIDO, lote: { id: 'lote-garrotes', situacao: 'encerrado' } })).toEqual({
      ok: false,
      erro: { codigo: 'lote_encerrado', loteId: 'lote-garrotes' },
    });
  });

  it('distribuição com dia do fato no futuro do dia da fazenda é recusada (D-710)', () => {
    expect(validarDistribuicao({ ...PEDIDO, diaDoFato: diaDeTeste('2026-12-03') })).toEqual({
      ok: false,
      erro: { codigo: 'dia_do_fato_no_futuro', diaDoFato: '2026-12-03', hojeNaFazenda: '2026-12-02' },
    });
  });

  it('distribuição atrasada, com dia do fato no passado, é aceita (D-093)', () => {
    expect(validarDistribuicao({ ...PEDIDO, diaDoFato: diaDeTeste('2026-11-25') }).ok).toBe(true);
  });
});

describe('D-306 · divergência da instrução: só a quantidade real, sem motivo', () => {
  it('3 sacos com instrução de 4 é aceito sem pedir motivo de divergência', () => {
    expect(validarDistribuicao({ ...PEDIDO, sacos: sacos(3) })).toMatchObject({
      ok: true,
      valor: { sacos: 3, sacosDaInstrucao: 4 },
    });
  });

  it('categoria sem plano: o lançamento é livre e o evento guarda "sem plano" (D-305)', () => {
    expect(validarDistribuicao({ ...PEDIDO, sacos: sacos(2), sacosDaInstrucao: SEM_PLANO })).toMatchObject({
      ok: true,
      valor: { sacos: 2, sacosDaInstrucao: SEM_PLANO },
    });
  });
});
