import { describe, expect, it } from 'vitest';
import { linhaDoTempoDaFazenda, type LidoDaLinhaDoTempo } from './linhaDoTempoDaFazenda.ts';

const BASE: LidoDaLinhaDoTempo = {
  hojeIso: '2026-12-04',
  fuso: 'America/Cuiaba',
  autores: new Map([['u1', 'Rafael']]),
  pastos: new Map([['p1', 'Mata 01']]),
  eventos: [
    {
      id: 'e1',
      tipo: 'pesagem',
      dia_fato: '2026-12-04',
      registrado_em: '2026-12-04T12:40:00Z',
      autor_id: 'u1',
      payload: { loteId: 'l1', linhas: [{ pesoMedioKg: 300, animaisPesados: 10 }] },
    },
    {
      id: 'e2',
      tipo: 'morte',
      dia_fato: '2026-12-02',
      registrado_em: '2026-12-02T13:00:00Z',
      autor_id: 'u1',
      payload: { loteId: 'l1', cabecas: 2 },
    },
  ],
  entregas: [{ id: 'en1', entregue_em: '2026-12-03T20:10:00Z', tipo: 'pan', ano: 2027, numero: 1 }],
  visitas: [
    { id: 'v1', dia: '2026-12-01', hora: '14:30:00', objetivo: 'Retiros Mata', consultor_id: 'u1', situacao: 'feita' },
  ],
  acoes: [{ id: 'a1', titulo: 'Trocar boia', feita_em: '2026-12-02T11:00:00Z', validada_em: null, situacao: 'feita' }],
  alertas: [
    {
      id: 'al1',
      titulo: 'Consumo abaixo do PAN',
      detalhe: 'Retiro Mata',
      gravidade: 'critico',
      aberto_em: '2026-12-04T14:00:00Z',
      situacao: 'aberto',
    },
  ],
};

describe('T-201 · linha do tempo lê eventos, entregas, visitas, ações e alertas', () => {
  it('monta os seis tipos e ordena do mais recente para o mais antigo', () => {
    const linha = linhaDoTempoDaFazenda(BASE);
    expect(linha.eventos.map((evento) => evento.tipo)).toEqual([
      'alerta',
      'rebanho',
      'entrega',
      'rebanho',
      'acao',
      'visita',
    ]);
    expect(linha.eventos[0]?.dia).toBe('Hoje · 04/12/2026');
    expect(linha.eventos[1]?.titulo).toBe('Pesagem · 1 linha(s)');
  });

  it('morte vira gravidade de perigo e cada tipo leva ao seu destino', () => {
    const linha = linhaDoTempoDaFazenda(BASE);
    const morte = linha.eventos.find((evento) => evento.titulo.startsWith('Morte'));
    expect(morte?.gravidade).toBe('danger');
    expect(morte?.destino).toBe('historicos-do-rebanho');
    expect(linha.eventos.find((evento) => evento.tipo === 'alerta')?.destino).toBe('alertas');
  });

  it('usa o nome de quem registrou quando a equipe pode ler', () => {
    expect(linhaDoTempoDaFazenda(BASE).eventos[1]?.detalhe).toContain('Rafael');
    const semNome = linhaDoTempoDaFazenda({ ...BASE, autores: new Map() });
    expect(semNome.eventos[1]?.detalhe).toContain('Equipe Máxima');
  });

  it('descarta o que passou de 90 dias e evento de tipo fora do feed', () => {
    const evento = {
      id: 'velho',
      tipo: 'pesagem',
      dia_fato: '2026-08-01',
      registrado_em: '2026-08-01T12:00:00Z',
      autor_id: 'u1',
      payload: {},
    };
    const linha = linhaDoTempoDaFazenda({
      ...BASE,
      eventos: [evento, { ...evento, id: 'fora', tipo: 'batida' }],
      entregas: [],
      visitas: [],
      acoes: [],
      alertas: [],
    });
    expect(linha.eventos).toEqual([]);
  });

  it('sem nenhum dado, o feed fica vazio com os períodos e a regra de privacidade', () => {
    const linha = linhaDoTempoDaFazenda({
      ...BASE,
      eventos: [],
      entregas: [],
      visitas: [],
      acoes: [],
      alertas: [],
    });
    expect(linha.eventos).toEqual([]);
    expect(linha.periodos).toHaveLength(3);
    expect(linha.regra).toContain('D-606');
  });
});
