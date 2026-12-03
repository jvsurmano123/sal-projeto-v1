import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { validarDistribuicao, type PedidoDeDistribuicao } from '../nutricao/distribuicao.ts';
import { criarSacos, type Sacos } from '../nutricao/sacos.ts';
import { diaDeTeste } from '../testes/index.ts';
import { paraDistribuicaoVersao2, validarDistribuicaoNoCocho } from './eventoDeDistribuicao.ts';

function sacos(quantidade: number): Sacos {
  const criados = criarSacos(quantidade);
  if (!criados.ok) throw new ErroInterno(`sacos de teste inválidos: ${String(quantidade)}`);
  return criados.valor;
}

const PEDIDO: PedidoDeDistribuicao = {
  diaDoFato: diaDeTeste('2026-12-02'),
  hojeNaFazenda: diaDeTeste('2026-12-02'),
  lote: { id: 'lote-bois', situacao: 'ativo' },
  cochoId: 'cocho-1',
  suplemento: 'suplemento-proteinado',
  sacos: sacos(7),
  sacosDaInstrucao: sacos(9),
};

describe('ENG-093 · D-871 · evento de distribuição versão 2 com os detalhes do cocho', () => {
  it('leva o modo, o problema no cocho, a observação e o ponto GPS', () => {
    const evento = validarDistribuicaoNoCocho({
      ...PEDIDO,
      modo: 'hoje',
      detalhes: {
        problemas: [{ tipo: 'cocho_ruim' }],
        observacao: 'Cocho com água da chuva',
        local: { latitude: -15.6, longitude: -56.1, precisaoEmMetros: 8 },
      },
    });

    expect(evento).toEqual({
      ok: true,
      valor: {
        tipo: 'distribuicao',
        payloadVersao: 2,
        loteId: 'lote-bois',
        cochoId: 'cocho-1',
        suplemento: 'suplemento-proteinado',
        sacos: 7,
        sacosDaInstrucao: 9,
        modo: 'hoje',
        detalhes: {
          problemas: [{ tipo: 'cocho_ruim' }],
          observacao: 'Cocho com água da chuva',
          local: { latitude: -15.6, longitude: -56.1, precisaoEmMetros: 8 },
        },
      },
    });
  });

  it('D-306 · sem detalhes, a quantidade real diferente da instrução entra sem motivo', () => {
    const evento = validarDistribuicaoNoCocho({ ...PEDIDO, modo: 'hoje', detalhes: {} });

    expect(evento.ok && evento.valor.detalhes).toEqual({ problemas: [], observacao: null, local: null });
    expect(evento.ok && 'motivo' in evento.valor).toBe(false);
  });

  it('as recusas do evento valem também na versão 2', () => {
    expect(
      validarDistribuicaoNoCocho({
        ...PEDIDO,
        lote: { id: 'lote-bois', situacao: 'encerrado' },
        modo: 'hoje',
        detalhes: {},
      }),
    ).toEqual({ ok: false, erro: { codigo: 'lote_encerrado', loteId: 'lote-bois' } });
    expect(
      validarDistribuicaoNoCocho({
        ...PEDIDO,
        modo: 'hoje',
        detalhes: { local: { latitude: 99, longitude: 0, precisaoEmMetros: 1 } },
      }),
    ).toEqual({ ok: false, erro: { codigo: 'ponto_gps_invalido' } });
  });

  it('ENG-093 · a versão 1 vira versão 2 lançada hoje e sem detalhes, com os mesmos sacos', () => {
    const versao1 = validarDistribuicao(PEDIDO);
    if (!versao1.ok) throw new ErroInterno('o pedido de teste devia valer');

    expect(paraDistribuicaoVersao2(versao1.valor)).toEqual({
      tipo: 'distribuicao',
      payloadVersao: 2,
      loteId: 'lote-bois',
      cochoId: 'cocho-1',
      suplemento: 'suplemento-proteinado',
      sacos: 7,
      sacosDaInstrucao: 9,
      modo: 'hoje',
      detalhes: { problemas: [], observacao: null, local: null },
    });
  });
});
