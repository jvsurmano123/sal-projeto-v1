import { describe, expect, it } from 'vitest';
import { instanteDeTeste } from '../testes/index.ts';
import { DIAS_DO_LINK_DA_ENTREGA, linkAbre, vencimentoDoLink } from './linkDaEntrega.ts';

describe('D-949 · o link da entrega vale 30 dias e pode ser revogado', () => {
  it('o link vale 30 dias', () => {
    expect(DIAS_DO_LINK_DA_ENTREGA).toBe(30);
  });

  it('o vencimento conta 30 dias a partir de agora, na mesma hora', () => {
    expect(vencimentoDoLink(instanteDeTeste('2026-12-10T15:00:00Z'))).toBe(instanteDeTeste('2027-01-09T15:00:00Z'));
  });

  it('renovar conta 30 dias a partir da renovação, não do vencimento antigo', () => {
    expect(vencimentoDoLink(instanteDeTeste('2027-01-20T09:30:00Z'))).toBe(instanteDeTeste('2027-02-19T09:30:00Z'));
  });

  it('o link abre antes de vencer e não abre no instante do vencimento nem depois', () => {
    const link = { venceEm: instanteDeTeste('2027-01-09T15:00:00Z'), revogadoEm: null };

    expect(linkAbre(link, instanteDeTeste('2027-01-09T14:59:59Z'))).toBe(true);
    expect(linkAbre(link, instanteDeTeste('2027-01-09T15:00:00Z'))).toBe(false);
    expect(linkAbre(link, instanteDeTeste('2027-02-01T00:00:00Z'))).toBe(false);
  });

  it('o link revogado não abre, mesmo dentro do prazo', () => {
    const link = {
      venceEm: instanteDeTeste('2027-01-09T15:00:00Z'),
      revogadoEm: instanteDeTeste('2026-12-15T10:00:00Z'),
    };

    expect(linkAbre(link, instanteDeTeste('2026-12-20T10:00:00Z'))).toBe(false);
  });
});
