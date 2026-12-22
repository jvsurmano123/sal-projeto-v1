import { expect, type Browser, type Page } from '@playwright/test';
import { agoraDoProcesso, consultar, diaNaFazenda } from '../campo/apoio';
import { CAMINHO_DO_LEITOR, PREVIA, desenharFotos } from '../campo/apoioDoDiaDeCampo';
import { arquivoDaCaptura, capturarNoCampo, capturarNoComputador } from './capturasDaVisita.ts';
import { entrarCompleto } from './entrarCompleto.ts';
import { entregarAoCliente } from './entregarAoCliente.ts';

const SERRA = '5eed0003-0000-4000-8000-000000000001';
const DONO = 'admin@serradourada.test';
const CONSULTOR = 'consultor@maxima.test';
const CAMPO = `/campo/${SERRA}`;
const ESPACO_DE_COCHO = 'Espaço de cocho por cabeça (cm)';
const COCHO_LIMPO = 'Cocho limpo e sem sobra velha';
const OBSERVACAO = 'Cocho curto no piquete da sede.';
const OBSERVACAO_GERAL = 'Equipe nova no cocho desde segunda.';
const RESUMO = 'Fazenda em ordem. O mais urgente é aumentar o cocho da sede.';
const FEITA = 'Aumentar o cocho da sede';
const ABERTA = 'Conferir a linha do cocho da mata';
const CELULAR = { width: 360, height: 740 };
const COMPUTADOR = { width: 1440, height: 900 };
const ESPERA = 30_000;
const ESPERA_LONGA = 90_000;
const DIAS_DE_PRAZO = 15;
const UM_DIA_EM_MS = 86_400_000;

export async function abrirAparelho(browser: Browser): Promise<Page> {
  const contexto = await browser.newContext({
    baseURL: PREVIA,
    viewport: CELULAR,
    geolocation: { latitude: -15.6, longitude: -56.1, accuracy: 10 },
    permissions: ['geolocation'],
  });
  await contexto.addInitScript({ path: CAMINHO_DO_LEITOR });
  return contexto.newPage();
}

async function esperarAGrade(pagina: Page): Promise<void> {
  const preparar = pagina.getByRole('button', { name: 'Baixar dados de hoje' });
  const grade = pagina.getByRole('heading', { name: 'O que vai lançar?' });
  await expect(preparar.or(grade)).toBeVisible({ timeout: ESPERA_LONGA });
  if (await preparar.isVisible()) await preparar.click();
  await expect(grade).toBeVisible({ timeout: ESPERA_LONGA });
}

export async function prepararOCelular(pagina: Page): Promise<void> {
  await entrarCompleto(pagina, CONSULTOR);
  await pagina.goto(CAMPO);
  await esperarAGrade(pagina);
  await pagina.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

async function chegar(pagina: Page, km: string): Promise<void> {
  await pagina.goto(`${CAMPO}/visita`);
  await pagina.getByRole('link', { name: 'Abrir visita avulsa' }).click({ timeout: ESPERA });
  await pagina.getByLabel('Km inicial do veículo').fill(km);
  await pagina.getByRole('button', { name: 'Fazer check-in' }).click();
  await expect(pagina.getByRole('heading', { name: 'Roteiro', exact: true })).toBeVisible({ timeout: ESPERA });
}

async function sair(pagina: Page, km: string): Promise<void> {
  await pagina.getByRole('button', { name: 'Ir para a saída' }).click();
  await pagina.getByLabel('Km final do veículo').fill(km);
  await pagina.getByRole('button', { name: 'Encerrar visita' }).click();
  await expect(pagina.getByRole('heading', { name: 'Onde você está?' })).toBeVisible({ timeout: ESPERA });
}

function itemDoRoteiro(pagina: Page, pergunta: string) {
  return pagina.getByRole('list', { name: 'Itens do roteiro' }).getByRole('listitem').filter({ hasText: pergunta });
}

async function abrirItem(pagina: Page, pergunta: string) {
  const item = itemDoRoteiro(pagina, pergunta);
  await item.getByRole('button', { expanded: false }).first().click();
  await expect(item.getByRole('radiogroup', { name: 'Como está?' })).toBeVisible();
  return item;
}

async function fotografar(pagina: Page, foto: string): Promise<void> {
  const secao = pagina.getByRole('region', { name: 'Foto', exact: true });
  await secao
    .locator('input[type="file"]')
    .setInputFiles({ name: 'cocho.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(foto, 'base64') });
  await expect(secao.getByText('Foto pronta')).toBeVisible();
}

function prazo(): string {
  return diaNaFazenda(new Date(agoraDoProcesso().getTime() + DIAS_DE_PRAZO * UM_DIA_EM_MS));
}

async function gerarAcao(pagina: Page, titulo: string): Promise<void> {
  const dono = consultar(`SELECT id FROM central.usuario WHERE email = '${DONO}'`);
  await pagina.getByRole('button', { name: 'Gerar ação' }).click();
  const acao = pagina.getByRole('region', { name: 'Gerar ação' });
  await acao.getByLabel('O que fazer').fill(titulo);
  await acao.getByLabel('Responsável').selectOption(dono);
  await acao.getByLabel('Área').selectOption('nutricao');
  await acao.getByLabel('Prazo').fill(prazo());
  await acao.getByRole('button', { name: 'Gerar ação' }).click();
  await expect(pagina.getByText(titulo, { exact: true })).toBeVisible();
}

export async function fazerAPrimeiraVisitaSemSinal(pagina: Page): Promise<void> {
  const [primeiraFoto = '', segundaFoto = ''] = await desenharFotos(pagina, 2);
  await pagina.context().setOffline(true);
  await chegar(pagina, '1000');
  await abrirItem(pagina, ESPACO_DE_COCHO);
  await pagina.getByLabel('Quanto mediu?').fill('25,5');
  await expect(pagina.getByRole('region', { name: 'Sugestão' })).toContainText('Você decide.');
  await pagina.getByRole('button', { name: 'Marcar Atenção' }).click();
  await pagina.getByLabel('O que você viu (opcional)').fill(OBSERVACAO);
  await fotografar(pagina, primeiraFoto);
  await pagina.getByRole('button', { name: 'Salvar item' }).click();
  await expect(pagina.getByRole('button', { name: 'Salvar item' })).toBeHidden();

  const item = await abrirItem(pagina, ESPACO_DE_COCHO);
  await gerarAcao(pagina, FEITA);
  await gerarAcao(pagina, ABERTA);
  await pagina.getByLabel('Quanto mediu?').fill('28');
  await expect(pagina.getByLabel('O que você viu (opcional)')).toHaveValue(OBSERVACAO);
  await fotografar(pagina, segundaFoto);
  await capturarNoCampo(pagina, 'celular-item-com-medida');
  await pagina.getByRole('button', { name: 'Salvar item' }).click();
  await expect(item.getByText('Resposta trocada. Vale a última.')).toBeVisible();
  await pagina.getByRole('textbox', { name: 'Observação', exact: true }).fill(OBSERVACAO_GERAL);
  await pagina.getByRole('button', { name: 'Salvar observação' }).click();
  await expect(pagina.getByText('Observação salva')).toBeVisible();
  await sair(pagina, '1080');
}

function visitasEncerradas(): ReadonlyArray<string> {
  const saida = consultar(
    `SELECT id FROM central.visita WHERE fazenda_id = '${SERRA}' AND objetivo = 'Visita avulsa'
     AND situacao = 'concluida' ORDER BY criado_em DESC, id DESC`,
  );
  return saida === '' ? [] : saida.split('\n');
}

export function lembrarVisitas(): ReadonlySet<string> {
  return new Set(visitasEncerradas());
}

export async function esperarNoServidor(antes: ReadonlySet<string>, fotos: number): Promise<string> {
  const nova = () => visitasEncerradas().find((id) => !antes.has(id)) ?? '';
  await expect.poll(nova, { timeout: ESPERA_LONGA }).not.toBe('');
  const visita = nova();
  const guardadas = () =>
    Number(
      consultar(
        `SELECT count(*) FROM central.evento_foto f JOIN central.evento e ON e.id = f.evento_id
         WHERE e.tipo = 'roteiro_item' AND e.payload ->> 'visitaId' = '${visita}'`,
      ),
    );
  await expect.poll(guardadas, { timeout: ESPERA_LONGA }).toBe(fotos);
  return visita;
}

function entregasDa(visita: string): number {
  return Number(
    consultar(
      `SELECT count(*) FROM central.entrega e JOIN central.documento_versao v ON v.id = e.documento_versao_id
       JOIN central.documento d ON d.id = v.documento_id WHERE d.visita_id::text = '${visita}'`,
    ),
  );
}

async function verAPrevia(pagina: Page, visita: string): Promise<void> {
  await pagina.getByRole('button', { name: 'Ver como o cliente recebe' }).click();
  await expect(pagina.getByText('Prévia. Nada foi entregue ainda.')).toBeVisible({ timeout: ESPERA_LONGA });
  await capturarNoComputador(pagina, 'computador-previa');
  expect(entregasDa(visita), 'a prévia não entrega').toBe(0);
  await pagina.getByRole('button', { name: 'Fechar' }).click();
}

export async function entregarNoComputador(pagina: Page, visita: string): Promise<void> {
  await pagina.setViewportSize(COMPUTADOR);
  await pagina.goto(`/visitas/${visita}/relatorio`);
  const relatorio = pagina.getByRole('article', { name: 'Relatório da visita' });
  const vimos = relatorio.getByRole('region', { name: 'O que vimos' });
  await expect(vimos.getByText(ESPACO_DE_COCHO)).toBeVisible({ timeout: ESPERA });
  await expect(vimos.getByText(/^Mediu 28 cm/)).toBeVisible();
  await expect(vimos.getByText(OBSERVACAO)).toBeVisible();
  for (const titulo of [FEITA, ABERTA])
    await expect(relatorio.getByRole('region', { name: 'O que combinamos' }).getByText(titulo)).toBeVisible();

  const resumo = relatorio.getByRole('textbox', { name: 'Resumo para o cliente' });
  await expect(resumo, 'a observação do celular já vem no resumo').toHaveValue(new RegExp(OBSERVACAO_GERAL));
  await resumo.fill(RESUMO);
  await resumo.blur();
  await expect(relatorio.getByText(/^Salvo às /)).toBeVisible({ timeout: ESPERA });
  await relatorio.getByRole('checkbox', { name: /^Vai no relatório: foto 1 de/ }).click();
  await expect(pagina.getByText('1 foto · 2 ações', { exact: true })).toBeVisible({ timeout: ESPERA });
  await expect(relatorio.getByText('Fica só na Máxima')).toBeVisible();
  await capturarNoComputador(pagina, 'computador-relatorio');
  await verAPrevia(pagina, visita);

  await entregarAoCliente(pagina);
  expect(entregasDa(visita)).toBe(1);
}

export async function lerEFazerComoDono(browser: Browser): Promise<void> {
  const pagina = await abrirAparelho(browser);
  await entrarCompleto(pagina, DONO);
  await pagina.goto(`/fazenda/${SERRA}`);
  await expect(pagina.getByText(RESUMO)).toBeVisible({ timeout: ESPERA });
  const combinado = pagina.getByRole('list', { name: 'O que combinamos' });
  await expect(combinado.getByText(FEITA)).toBeVisible();
  await expect(combinado.getByText(ABERTA)).toBeVisible();
  await capturarNoComputador(pagina, 'dono-inicio');
  const espera = pagina.waitForEvent('download');
  await pagina.getByRole('button', { name: 'Ler relatório' }).click();
  const arquivo = await espera;
  expect(arquivo.suggestedFilename()).toBe('Relatório da visita v1.pdf');
  await arquivo.saveAs(arquivoDaCaptura('relatorio-entregue.pdf'));

  await pagina.goto(CAMPO);
  await esperarAGrade(pagina);
  await pagina.goto(`${CAMPO}/acoes`);
  const cartao = pagina.getByRole('button', { name: new RegExp(`^${FEITA}`) });
  await expect(cartao).toBeVisible({ timeout: ESPERA });
  if ((await cartao.getAttribute('aria-expanded')) === 'false') await cartao.click();
  await pagina.getByRole('button', { name: `Marcar feita: ${FEITA}` }).click({ timeout: ESPERA });
  await expect
    .poll(() => consultar(`SELECT situacao FROM central.acao_do_plano WHERE titulo = '${FEITA}'`), {
      timeout: ESPERA_LONGA,
    })
    .toBe('feita');
  await pagina.context().close();
}

export async function fazerASegundaVisita(pagina: Page): Promise<void> {
  await pagina.setViewportSize(CELULAR);
  await pagina.goto(`${CAMPO}/pronto`);
  await pagina.getByRole('button', { name: 'Baixar de novo' }).click({ timeout: ESPERA });
  await expect(pagina.getByRole('button', { name: 'Baixar de novo' })).toBeEnabled({ timeout: ESPERA_LONGA });
  await pagina.context().setOffline(true);
  await chegar(pagina, '1080');
  const antes = pagina.getByRole('region', { name: 'Antes de entrar' });
  await expect(antes.getByText(RESUMO)).toBeVisible();
  const combinado = antes.getByRole('region', { name: 'O que ficou combinado' });
  await expect(combinado.getByRole('listitem').filter({ hasText: FEITA })).toContainText('Feita, a conferir');
  await expect(combinado.getByRole('listitem').filter({ hasText: ABERTA })).toContainText('Aberta');
  await capturarNoCampo(pagina, 'celular-antes-de-entrar');
  await abrirItem(pagina, COCHO_LIMPO);
  await pagina.getByRole('radio', { name: 'Ok', exact: true }).click();
  await pagina.getByRole('button', { name: 'Salvar item' }).click();
  await expect(itemDoRoteiro(pagina, COCHO_LIMPO).getByText('Ok', { exact: true })).toBeVisible();
  await sair(pagina, '1160');
}

export async function conferirDesdeAUltima(pagina: Page, visita: string): Promise<void> {
  await pagina.setViewportSize(COMPUTADOR);
  await pagina.goto(`/visitas/${visita}/relatorio`);
  const desde = pagina.getByRole('region', { name: 'Desde a última visita' });
  await expect(desde.getByRole('listitem').filter({ hasText: FEITA })).toContainText('Feita, a conferir', {
    timeout: ESPERA,
  });
  await expect(desde.getByRole('listitem').filter({ hasText: ABERTA })).toContainText('Aberta');
  await capturarNoComputador(pagina, 'computador-segunda-visita');
  await pagina.goto('/meu-dia');
  await expect(pagina.getByRole('heading', { name: 'Relatórios a entregar' })).toBeVisible({ timeout: ESPERA });
  await expect(pagina.locator(`a[href="/visitas/${visita}/relatorio"]`)).toContainText('Vence em 7 dias', {
    timeout: ESPERA,
  });
  await capturarNoComputador(pagina, 'computador-meu-dia');
}
