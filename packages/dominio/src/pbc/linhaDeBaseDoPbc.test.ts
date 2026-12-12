import { describe, expect, it } from 'vitest';
import { MESES_DA_LINHA_DE_BASE_DO_PBC, periodoDaLinhaDeBaseDoPbc } from './linhaDeBaseDoPbc.ts';

describe('D-168 ajustada pela D-984 · a linha de base são os 3 primeiros meses depois da implantação', () => {
  it('a linha de base dura 3 meses (D-168)', () => {
    expect(MESES_DA_LINHA_DE_BASE_DO_PBC).toBe(3);
  });

  it('D-984 · sem implantação registrada não há linha de base', () => {
    expect(periodoDaLinhaDeBaseDoPbc({ implantadaEm: null, hoje: '2026-12-10' })).toEqual({
      situacao: 'sem_implantacao',
    });
  });

  it('implantada em 10/03 a linha de base vai de 10/03 a 09/06 e já fechou em dezembro', () => {
    expect(periodoDaLinhaDeBaseDoPbc({ implantadaEm: '2026-03-10', hoje: '2026-12-10' })).toEqual({
      situacao: 'fechada',
      inicio: '2026-03-10',
      fim: '2026-06-09',
    });
  });

  it('antes de fechar os 3 meses a linha de base ainda está em formação, sem número para comparar', () => {
    expect(periodoDaLinhaDeBaseDoPbc({ implantadaEm: '2026-11-01', hoje: '2026-12-10' })).toEqual({
      situacao: 'em_formacao',
      inicio: '2026-11-01',
      fim: '2027-01-31',
    });
  });

  it('borda: no último dia do período ainda está em formação; no dia seguinte fecha', () => {
    expect(periodoDaLinhaDeBaseDoPbc({ implantadaEm: '2026-03-10', hoje: '2026-06-09' }).situacao).toBe('em_formacao');
    expect(periodoDaLinhaDeBaseDoPbc({ implantadaEm: '2026-03-10', hoje: '2026-06-10' }).situacao).toBe('fechada');
  });

  it('borda: implantada no fim de novembro, o período termina antes do fim de fevereiro', () => {
    expect(periodoDaLinhaDeBaseDoPbc({ implantadaEm: '2026-11-30', hoje: '2027-03-15' })).toEqual({
      situacao: 'fechada',
      inicio: '2026-11-30',
      fim: '2027-02-27',
    });
  });

  it('borda: virada de ano, implantada em 15/12 fecha em 14/03', () => {
    expect(periodoDaLinhaDeBaseDoPbc({ implantadaEm: '2026-12-15', hoje: '2027-03-15' })).toEqual({
      situacao: 'fechada',
      inicio: '2026-12-15',
      fim: '2027-03-14',
    });
  });

  it('data de implantação inválida é tratada como sem implantação', () => {
    expect(periodoDaLinhaDeBaseDoPbc({ implantadaEm: '10/03/2026', hoje: '2026-12-10' })).toEqual({
      situacao: 'sem_implantacao',
    });
  });
});
