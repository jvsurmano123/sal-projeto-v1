import type { EventoDoRebanhoDaTelaDeRebanho, MesDoHistoricoDaTelaDeRebanho } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDosHistoricos } from './planilhaDosHistoricos.ts';

const MESES: readonly MesDoHistoricoDaTelaDeRebanho[] = [
  { id: '2026-11', rotulo: 'novembro 2026', eventos: 1, nascimentos: 0, mortes: 1 },
  { id: '2026-10', rotulo: 'outubro 2026', eventos: 1, nascimentos: 7, mortes: 0 },
];

const NASCIMENTO: EventoDoRebanhoDaTelaDeRebanho = {
  id: 'e1',
  mes: '2026-10',
  dia: '12/10',
  tipo: 'nascimento',
  lote: 'Vacas paridas',
  detalhe: '4 M · 3 F',
  quantidade: 7,
  pasto: 'Pasto 03',
  registradoPor: 'Valdir',
  autorId: 'usuario-valdir',
  envio: 'enviado',
  acao: null,
};

const MORTE: EventoDoRebanhoDaTelaDeRebanho = {
  ...NASCIMENTO,
  id: 'e2',
  mes: '2026-11',
  dia: '03/11',
  tipo: 'morte',
  lote: 'Garrotes',
  detalhe: 'Picada de cobra',
  quantidade: 1,
  pasto: 'Brejão',
  registradoPor: 'Joana',
  autorId: 'usuario-joana',
  envio: 'com-problema',
  acao: 'decidir-revisao',
};

describe('E16 · D-844 · a planilha dos históricos do rebanho sai dos eventos da tela, sem simulação', () => {
  it('tem uma aba "Eventos" com as mesmas colunas da tabela da tela e o mês na frente', () => {
    const [aba] = abasDaPlanilhaDosHistoricos(MESES, [NASCIMENTO, MORTE]);
    expect(aba?.nome).toBe('Eventos');
    expect(aba?.colunas.map((coluna) => coluna.titulo)).toEqual([
      'Mês',
      'Dia',
      'Tipo',
      'Lote',
      'Detalhe',
      'Qtd',
      'Pasto',
      'Registrado por',
      'Envio',
    ]);
  });

  it('agrupa as linhas na ordem dos meses da tela, com tipo e envio por extenso e a quantidade como número', () => {
    const [aba] = abasDaPlanilhaDosHistoricos(MESES, [NASCIMENTO, MORTE]);
    expect(aba?.linhas).toEqual([
      ['novembro 2026', '03/11', 'Morte', 'Garrotes', 'Picada de cobra', 1, 'Brejão', 'Joana', 'Com problema'],
      ['outubro 2026', '12/10', 'Nascimento', 'Vacas paridas', '4 M · 3 F', 7, 'Pasto 03', 'Valdir', 'Enviado'],
    ]);
  });

  it('só leva os eventos que a tela mostra com o filtro aplicado', () => {
    const [aba] = abasDaPlanilhaDosHistoricos(MESES, [NASCIMENTO]);
    expect(aba?.linhas).toHaveLength(1);
    expect(aba?.linhas[0]?.[2]).toBe('Nascimento');
  });

  it('sem eventos, a aba sai só com o cabeçalho', () => {
    const [aba] = abasDaPlanilhaDosHistoricos(MESES, []);
    expect(aba?.linhas).toEqual([]);
  });
});
