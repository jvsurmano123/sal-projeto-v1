import { devices, expect, test } from '@playwright/test';
import {
  adicionarSemeador,
  agoraDoProcesso,
  diaNaFazenda,
  emularAparelhoDeEntrada,
  entrarNoCampo,
  esperarTudoEnviado,
  eventosDaFazenda,
  eventosNovos,
  exigirUnicos,
  faixaDoCampo,
  idsDosEventos,
  lancarFato,
  lerDadosDoConflito,
  motivoDaRevisaoNoBanco,
} from './apoio';

const APARELHO = devices['Pixel 7'];

test.describe('D-990 · issue 239 · dois aparelhos no mesmo lote: morte × transferência', () => {
  test('o aparelho B fica em revisão e a faixa dele mostra 1 conflito enviado para revisão', async ({ browser }) => {
    const contextoA = await browser.newContext({ ...APARELHO });
    const contextoB = await browser.newContext({ ...APARELHO });
    const paginaA = await contextoA.newPage();
    const paginaB = await contextoB.newPage();
    const antes = idsDosEventos(eventosDaFazenda());

    await emularAparelhoDeEntrada(paginaA);
    await emularAparelhoDeEntrada(paginaB);
    await paginaA.goto('/entrar?voltar=%2Fcampo');
    await entrarNoCampo(paginaA, 'admin@serradourada.test');
    await paginaB.goto('/entrar?voltar=%2Fcampo');
    await entrarNoCampo(paginaB, 'admin@serradourada.test');
    await adicionarSemeador(paginaA);
    await adicionarSemeador(paginaB);

    const conflito = await lerDadosDoConflito(paginaA);
    const hoje = diaNaFazenda(agoraDoProcesso());

    await contextoA.setOffline(true);
    await contextoB.setOffline(true);
    const idDaMorte = await lancarFato(paginaA, hoje, {
      tipo: 'morte',
      payload: {
        loteId: conflito.loteId,
        composicaoId: conflito.morte.composicaoId,
        cabecas: conflito.morte.cabecas,
        causaId: conflito.causaId,
        descricao: null,
        observacao: null,
      },
    });
    const idDaTransferencia = await lancarFato(paginaB, hoje, {
      tipo: 'transferencia',
      payload: {
        loteId: conflito.loteId,
        destinos: [
          {
            pastoId: conflito.pastoDestinoId,
            juntarComLoteId: null,
            novoNome: `${conflito.loteNome} transferido`,
            linhas: [{ composicaoId: conflito.transferencia.composicaoId, cabecas: conflito.transferencia.cabecas }],
          },
        ],
      },
    });

    await contextoA.setOffline(false);
    await esperarTudoEnviado(paginaA);

    await contextoB.setOffline(false);
    await expect(faixaDoCampo(paginaB, /1 conflito enviado para revisão/)).toBeVisible({ timeout: 180_000 });

    const novos = eventosNovos(antes);
    exigirUnicos(novos, 2);
    const porId = new Map(novos.map((evento) => [evento.id, evento]));
    expect(porId.get(idDaMorte)?.tipo).toBe('morte');
    expect(porId.get(idDaMorte)?.situacao).toBe('aceito');
    expect(porId.get(idDaTransferencia)?.tipo).toBe('transferencia');
    expect(porId.get(idDaTransferencia)?.situacao).toBe('em_revisao');
    expect(motivoDaRevisaoNoBanco(idDaTransferencia)).toBe('conflito_versao');
  });
});
