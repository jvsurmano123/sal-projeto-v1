import { expect, test } from '@playwright/test';
import {
  FAZENDA_ID,
  adicionarSemeador,
  diasAteHoje,
  emularAparelhoDeEntrada,
  entrarNoCampo,
  esperarTudoEnviado,
  eventosDaFazenda,
  eventosNovos,
  exigirUnicos,
  idsDosEventos,
  semear,
} from './apoio';

const DIAS_SEM_SINAL = 7;
const LANCAMENTOS_DO_CENARIO = 400;

function porDia(total: number, dias: number): ReadonlyArray<number> {
  const base = Math.floor(total / dias);
  const resto = total - base * dias;
  return Array.from({ length: dias }, (_, posicao) => base + (posicao < resto ? 1 : 0));
}

test.describe.configure({ mode: 'serial' });

test.describe('D-990 · issue 238 · 7 dias sem sinal com 400 lançamentos: nada perdido nem duplicado', () => {
  test('o envio depois dos 7 dias grava os 400 eventos uma única vez cada', async ({ page, context }) => {
    await emularAparelhoDeEntrada(page);
    const antes = idsDosEventos(eventosDaFazenda());

    await page.goto('/entrar?voltar=%2Fcampo');
    await entrarNoCampo(page, 'admin@serradourada.test');
    await adicionarSemeador(page);

    const dias = diasAteHoje(DIAS_SEM_SINAL);
    const quantidades = porDia(LANCAMENTOS_DO_CENARIO, DIAS_SEM_SINAL);
    const semeados: string[] = [];

    await context.setOffline(true);
    for (const [posicao, dia] of dias.entries()) {
      await page.clock.setFixedTime(dia.instante);
      const ids = await semear(page, {
        fazendaId: FAZENDA_ID,
        dia: dia.dia,
        quantidade: quantidades[posicao] ?? 0,
        inicio: posicao,
      });
      semeados.push(...ids);
    }
    expect(semeados.length).toBe(LANCAMENTOS_DO_CENARIO);
    expect(new Set(semeados).size).toBe(LANCAMENTOS_DO_CENARIO);

    await context.setOffline(false);
    await page.reload();
    await esperarTudoEnviado(page);

    const novos = eventosNovos(antes);
    exigirUnicos(novos, LANCAMENTOS_DO_CENARIO);
    const noBanco = idsDosEventos(novos);
    for (const id of semeados) expect(noBanco.has(id), id).toBe(true);
    expect(new Set(novos.map(({ tipo }) => tipo)).size).toBeGreaterThan(1);
  });
});
