import { test } from '@playwright/test';
import {
  abrirAparelho,
  conferirDesdeAUltima,
  entregarNoComputador,
  esperarNoServidor,
  fazerAPrimeiraVisitaSemSinal,
  fazerASegundaVisita,
  lembrarVisitas,
  lerEFazerComoDono,
  prepararOCelular,
} from './passosDaVisitaCompleta.ts';

test('SAA-267 · duas visitas seguidas: do preparo sem sinal ao relatório, sem digitar nada duas vezes', async ({
  browser,
}) => {
  const pagina = await abrirAparelho(browser);
  const antes = lembrarVisitas();
  await test.step('o consultor baixa os dados', () => prepararOCelular(pagina));
  await test.step('1ª visita, sem sinal, no celular de 360 px', () => fazerAPrimeiraVisitaSemSinal(pagina));
  await pagina.context().setOffline(false);
  const primeira = await test.step('o sinal volta e tudo sobe', () => esperarNoServidor(antes, 2));
  await test.step('o consultor entrega o relatório no computador', () => entregarNoComputador(pagina, primeira));
  await test.step('o dono lê no Início, abre o PDF e marca uma ação como feita', () => lerEFazerComoDono(browser));
  const depois = lembrarVisitas();
  await test.step('2ª visita: o preparo mostra a feita e a aberta', () => fazerASegundaVisita(pagina));
  await pagina.context().setOffline(false);
  const segunda = await test.step('a segunda visita sobe', () => esperarNoServidor(depois, 0));
  await test.step('o relatório traz as duas em "Desde a última visita"', () => conferirDesdeAUltima(pagina, segunda));
  await pagina.context().close();
});
