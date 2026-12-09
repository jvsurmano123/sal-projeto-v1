import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '../testes/index.ts';
import type { PayloadsDoCampo } from './lancamento.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';
import {
  alocarTransferencia,
  cabecasDaTransferencia,
  pastosBloqueadosPorTransferencia,
  repartirLinhas,
  transferenciasPendentes,
} from './transferenciaPendente.ts';

const PASTO_NOVO = '00000000-0000-4000-8003-000000000099';

function pacoteComDoisDestinos(): PacoteDoCampo {
  return pacoteDoCampoDeTeste({
    pastos: [
      { id: I.pastoBuriti, nome: 'Buriti', retiroId: I.retiroNorte, areaHa: 40 },
      { id: I.pastoIpe, nome: 'Ipê', retiroId: I.retiroNorte, areaHa: 35 },
      { id: PASTO_NOVO, nome: 'Mangueira', retiroId: I.retiroNorte, areaHa: 22 },
      { id: I.pastoSul, nome: 'Sul', retiroId: I.retiroSul, areaHa: 50 },
    ],
  });
}

const TRANSFERENCIA: PayloadsDoCampo['transferencia'] = {
  loteId: I.loteGarrotes,
  destinos: [
    {
      pastoId: I.pastoIpe,
      juntarComLoteId: null,
      novoNome: 'Garrotes novos',
      linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 100 }],
    },
  ],
};

describe('T-543 · alocar a transferência no retiro de destino', () => {
  it('reparte as cabeças do lote entre os pastos escolhidos mantendo a composição', () => {
    const resultado = alocarTransferencia(pacoteComDoisDestinos(), TRANSFERENCIA, [
      { pastoId: I.pastoIpe, cabecas: 60 },
      { pastoId: PASTO_NOVO, cabecas: 40 },
    ]);

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor.destinos).toEqual([
      {
        pastoId: I.pastoIpe,
        juntarComLoteId: null,
        novoNome: 'Garrotes novos',
        linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 60 }],
      },
      {
        pastoId: PASTO_NOVO,
        juntarComLoteId: null,
        novoNome: 'Garrotes novos 2',
        linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 40 }],
      },
    ]);
  });

  it('recusa quando a soma não fecha com o total do pedido', () => {
    const resultado = alocarTransferencia(pacoteComDoisDestinos(), TRANSFERENCIA, [
      { pastoId: I.pastoIpe, cabecas: 90 },
    ]);

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'soma_nao_fecha', campo: 'alocacao', limite: 100 } });
  });

  it('recusa pasto de outro retiro e pasto repetido', () => {
    const outroRetiro = alocarTransferencia(pacoteComDoisDestinos(), TRANSFERENCIA, [
      { pastoId: I.pastoSul, cabecas: 100 },
    ]);
    const repetido = alocarTransferencia(pacoteComDoisDestinos(), TRANSFERENCIA, [
      { pastoId: I.pastoIpe, cabecas: 50 },
      { pastoId: I.pastoIpe, cabecas: 50 },
    ]);

    expect(outroRetiro).toMatchObject({ erro: { codigo: 'destino_invalido', campo: 'pastoId' } });
    expect(repetido).toMatchObject({ erro: { codigo: 'destino_invalido', campo: 'pastoId' } });
  });

  it('conta as cabeças do pedido a partir das linhas dos destinos', () => {
    expect(cabecasDaTransferencia(TRANSFERENCIA)).toBe(100);
  });

  it('a primeira linha do lote enche primeiro', () => {
    const pacote = pacoteDoCampoDeTeste();
    const lote = pacote.lotes.find(({ id }) => id === I.loteGarrotes);
    expect(lote).toBeDefined();
    if (lote === undefined) return;
    expect(repartirLinhas(lote, [70, 30])).toEqual([
      [{ composicaoId: I.linhaGarrotes, cabecas: 70 }],
      [{ composicaoId: I.linhaGarrotes, cabecas: 30 }],
    ]);
  });
});

describe('T-543 · pasto bloqueado enquanto a transferência está pendente', () => {
  const pendente = {
    id: '01900000-0000-7000-9000-0000000000ff',
    tipo: 'transferencia',
    diaFato: '2026-12-03',
    registradoEm: '2026-12-03T12:00:00.000Z',
    autorId: I.usuario,
    situacao: 'aguardando_aprovacao' as const,
    payload: { ...TRANSFERENCIA },
  };

  it('lista o pedido pendente com origem, destinos e cabeças', () => {
    const pacote = pacoteDoCampoDeTeste({ eventos: [pendente] });

    expect(transferenciasPendentes(pacote)).toEqual([
      {
        eventoId: pendente.id,
        autorId: pendente.autorId,
        registradoEm: pendente.registradoEm,
        loteId: I.loteGarrotes,
        pastoDeOrigemId: I.pastoBuriti,
        pastosDeDestino: [I.pastoIpe],
        cabecasPorPasto: [{ pastoId: I.pastoIpe, cabecas: 100 }],
        cabecas: 100,
      },
    ]);
  });

  it('bloqueia o pasto de origem até a decisão e ignora evento já decidido', () => {
    const pacote = pacoteDoCampoDeTeste({
      eventos: [pendente, { ...pendente, id: '01900000-0000-7000-9000-0000000000fe', situacao: 'aceito' }],
    });

    expect([...pastosBloqueadosPorTransferencia(pacote)]).toEqual([I.pastoBuriti]);
  });
});
