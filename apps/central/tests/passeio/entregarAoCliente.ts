import { expect, type Page } from '@playwright/test';

const ESPERA_DO_PDF = 90_000;

export async function entregarAoCliente(pagina: Page): Promise<void> {
  await pagina.getByRole('button', { name: 'Entregar ao cliente' }).click();
  const confirmar = pagina.getByRole('dialog');
  await expect(confirmar).toContainText('Depois de entregue, esta versão não muda.', { timeout: ESPERA_DO_PDF });
  await confirmar.getByRole('button', { name: 'Entregar ao cliente' }).click();
  await expect(pagina.getByText(/^Entregue em .* · versão 1$/)).toBeVisible({ timeout: ESPERA_DO_PDF });
}
