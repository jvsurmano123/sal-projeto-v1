import { expect, test } from '@playwright/test';
import { PORTA_DE_DESENVOLVIMENTO } from '../../vite.config';
import { entrarCompleto } from './entrarCompleto.ts';
import { entregarAoCliente } from './entregarAoCliente.ts';

const SERRA = '5eed0003-0000-4000-8000-000000000001';
const VISITA_CONCLUIDA = '5eed0039-0000-4000-8000-000000000001';
const CONTEXTO = {
  baseURL: `http://localhost:${String(PORTA_DE_DESENVOLVIMENTO)}`,
  viewport: { width: 1440, height: 900 },
};

test('E2 · D-173 · D-174 · D-317 · o consultor entrega o relatório da visita e o dono o vê e o abre', async ({
  browser,
}) => {
  const consultor = await browser.newPage(CONTEXTO);
  await entrarCompleto(consultor, 'consultor@maxima.test');
  await consultor.goto(`/visitas/${VISITA_CONCLUIDA}/relatorio`);
  await expect(consultor.getByText(/a entrega ao cliente em PDF ainda não está ligada/)).toHaveCount(0);
  const resumo = consultor.getByRole('textbox', { name: 'Resumo para o cliente' });
  await resumo.fill('Fazenda conferida com a equipe.');
  await resumo.blur();
  await expect(consultor.getByText(/^Salvo às /)).toBeVisible({ timeout: 15_000 });
  await entregarAoCliente(consultor);
  await consultor.close();

  const dono = await browser.newPage(CONTEXTO);
  await entrarCompleto(dono, 'admin@serradourada.test');
  await dono.goto(`/fazenda/${SERRA}/entregas`);
  const relatorio = dono.getByRole('button', { name: /^Relatório de visita \d{4}/ });
  await expect(relatorio).toBeVisible({ timeout: 15_000 });
  await expect(relatorio.getByText('Nova · não aberta')).toBeVisible();
  await relatorio.click();
  const leituraGravada = dono.waitForResponse(
    (resposta) => resposta.url().includes('/rpc/marcar_entrega_lida') && resposta.request().method() === 'POST',
  );
  await dono.getByRole('button', { name: /^Abrir Relatório de visita \d{4}$/ }).click();
  expect((await leituraGravada).ok()).toBe(true);
  await expect(relatorio.getByText('v1 · vigente')).toBeVisible();
  await expect(dono.getByText('Não deu para registrar a leitura. Tente de novo.')).toHaveCount(0);

  await dono.reload();
  await expect(dono.getByRole('button', { name: /^Relatório de visita \d{4}/ }).getByText('v1 · vigente')).toBeVisible({
    timeout: 15_000,
  });
  await dono.close();
});
