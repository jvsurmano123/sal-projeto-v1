import { test } from '@playwright/test';
import { eventosDaFazenda, eventosNovos, exigirUnicos, idsDosEventos } from './apoio';
import { CAMINHO_DO_LEITOR, lerAparelho } from './apoioDoDiaDeCampo';
import { conferirIgualdade } from './igualdadeDoDiaDeCampo';
import {
  MINUTOS,
  TOTAL,
  cairNaSextaFoto,
  cairNoSegundoLote,
  corrigirEEnviar,
  darRetirosAoJoaquim,
  devolverAoValdir,
  firmarOSinal,
  trabalharSemSinal,
  trocarDePessoaNoAparelho,
} from './passosDoDiaDeCampo';

test.use({ permissions: ['geolocation'], geolocation: { latitude: -15, longitude: -55, accuracy: 10 } });

test.describe('SAA-263 · dia de campo inteiro: nada se perde e nada se repete', () => {
  test.beforeEach(() => {
    darRetirosAoJoaquim('mata_e_sede');
  });

  test.afterEach(() => {
    darRetirosAoJoaquim('so_a_mata');
  });

  test('32 lançamentos com foto, um recusado e um de outra pessoa, sobem uma vez só depois de duas quedas', async ({
    page: primeira,
    context,
  }) => {
    test.setTimeout(8 * MINUTOS);
    const dia = { context, antes: idsDosEventos(eventosDaFazenda()) };
    await context.addInitScript({ path: CAMINHO_DO_LEITOR });

    const fotos = await test.step('Valdir lança sem sinal e sai; Joaquim entra no mesmo aparelho', () =>
      trocarDePessoaNoAparelho(primeira, dia));
    const aberto = await test.step('Joaquim abre sem sinal, lança 31, fecha e reabre no meio', () =>
      trabalharSemSinal(dia, fotos));
    const { page, guardados } = aberto;
    const lote = await test.step('o sinal volta e cai depois que o servidor gravou o segundo lote', () =>
      cairNoSegundoLote(dia, page));
    const foto = await test.step('o sinal volta e cai depois que o servidor guardou a sexta foto', () =>
      cairNaSextaFoto(dia, aberto));
    await test.step('o sinal firma: sobe tudo do Joaquim, menos o recusado', () =>
      firmarOSinal(dia, page, { lote, foto }));
    await test.step('Joaquim corrige o recusado, e ele sobe com a foto', () => corrigirEEnviar(page));
    await test.step('Valdir entra de novo e o lançamento dele sobe', () => devolverAoValdir(page));
    await test.step('servidor e aparelho têm os mesmos lançamentos e as mesmas fotos', async () => {
      exigirUnicos(eventosNovos(dia.antes), TOTAL);
      conferirIgualdade(await lerAparelho(page), guardados);
    });
  });
});
