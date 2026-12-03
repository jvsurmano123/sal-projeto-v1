import type { CanalDaEntrega } from '@central/aplicacao';
import { criarCanalDaEntregaEmMemoria, type CanalDaEntregaEmMemoria } from '@central/aplicacao/testes';
import { falha } from '@central/dominio';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abrirCentral,
  CHAVE_DE_ENTREGA_DE_TESTE,
  CONSULTOR_DE_TESTE,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
} from '../../../app/cenarioDeTeste';

const ENDERECO_DA_PREVIA = 'blob:previa-de-teste';
const CHAVE = CHAVE_DE_ENTREGA_DE_TESTE;
const ESPERA_DA_TELA = { timeout: 5000 };

vi.setConfig({ testTimeout: 20_000 });

function abrirEntrega(caminho: string, canal: CanalDaEntregaEmMemoria = criarCanalDaEntregaEmMemoria()) {
  const aberta = abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho,
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
    canalDaEntrega: canal,
  });
  return { ...aberta, canal };
}

beforeEach(() => {
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: vi.fn(() => ENDERECO_DA_PREVIA), revokeObjectURL: vi.fn() }),
  );
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('T-293 · D-175 · prévia e entrega do PDF de uma versão publicada', () => {
  it('mostra a capa da versão, o comentário que vai no PDF e as ações Ver prévia, Baixar PDF e Entregar', async () => {
    abrirEntrega('/fazendas/fazenda-exemplo/lotacao/entregar/2');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Entregar a lotação · v2' }, ESPERA_DA_TELA),
    ).toBeTruthy();
    expect(screen.getByRole('figure', { name: 'Capa do PDF' }).textContent).toContain(
      'Agropecuária Exemplo · Fazenda Exemplo · publicada por Renata Alves em 01/12/2026',
    );
    expect(screen.getByLabelText('Comentário do consultor (vai no PDF)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver prévia' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Baixar PDF' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Pastagem');
  });

  it('a prévia manda o comentário e mostra o PDF gerado, sem entregar', async () => {
    const { canal } = abrirEntrega('/fazendas/fazenda-exemplo/pan/entregar/3?ano=2027');

    fireEvent.change(await screen.findByLabelText('Comentário do consultor (vai no PDF)', undefined, ESPERA_DA_TELA), {
      target: { value: '  Conferir o creep de setembro.  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ver prévia' }));

    expect((await screen.findByTitle('Prévia do PDF', undefined, ESPERA_DA_TELA)).getAttribute('src')).toBe(
      ENDERECO_DA_PREVIA,
    );
    expect(canal.previas).toEqual([
      { fazendaId: 'fazenda-exemplo', tipo: 'pan', ano: 2027, versao: 3, comentario: 'Conferir o creep de setembro.' },
    ]);
    expect(canal.entregas).toEqual([]);
    expect(screen.getByRole('heading', { level: 2, name: 'Entregar o PAN 2027 · v3' })).toBeTruthy();
  });

  it('entregar guarda o PDF, mostra Entregue e libera Baixar PDF do arquivo guardado', async () => {
    const { canal } = abrirEntrega('/fazendas/fazenda-exemplo/planejamento-forrageiro/entregar/1?ano=2027');

    fireEvent.click(await screen.findByRole('button', { name: 'Entregar v1' }, ESPERA_DA_TELA));

    expect(await screen.findByText('Entregue v1', undefined, ESPERA_DA_TELA)).toBeTruthy();
    expect(canal.entregas).toEqual([
      {
        fazendaId: 'fazenda-exemplo',
        tipo: 'planejamento_alimentar',
        ano: 2027,
        versao: 1,
        comentario: null,
        entregaId: CHAVE,
      },
    ]);
    const baixar = screen.getByRole('button', { name: 'Baixar PDF' });
    expect(baixar.hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: 'Entregar v1' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(baixar);
    await waitFor(() => {
      expect(canal.baixados).toEqual([`fazenda-exemplo/${CHAVE}.pdf`]);
    });
  });
});

describe('D-724 · D-302 · recusas da entrega com o que fazer', () => {
  it('versão em rascunho: diz para publicar antes', async () => {
    abrirEntrega(
      '/fazendas/fazenda-exemplo/lotacao/entregar/3',
      criarCanalDaEntregaEmMemoria({ entregar: { codigo: 'versao_nao_publicada' } }),
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Entregar v3' }, ESPERA_DA_TELA));

    expect((await screen.findByRole('alert', undefined, ESPERA_DA_TELA)).textContent).toBe(
      'A versão 3 ainda é rascunho. Publique antes de gerar o PDF.',
    );
  });

  it('consultor secundário: a prévia funciona, mas a entrega é só do responsável', async () => {
    abrirEntrega(
      '/fazendas/fazenda-exemplo/lotacao/entregar/2',
      criarCanalDaEntregaEmMemoria({ entregar: { codigo: 'sem_permissao' } }),
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Entregar v2' }, ESPERA_DA_TELA));

    expect((await screen.findByRole('alert', undefined, ESPERA_DA_TELA)).textContent).toBe(
      'Só o consultor responsável pela fazenda entrega este documento.',
    );
  });

  it('sem conexão ao abrir: explica e oferece tentar de novo', async () => {
    abrirEntrega(
      '/fazendas/fazenda-exemplo/lotacao/entregar/2',
      criarCanalDaEntregaEmMemoria({ resumir: { codigo: 'sem_conexao' } }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Não foi possível abrir a entrega' }, ESPERA_DA_TELA),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('PAN sem o ano no endereço: avisa que a entrega abre pela barra do documento', async () => {
    abrirEntrega('/fazendas/fazenda-exemplo/pan/entregar/3');

    expect(await screen.findByRole('heading', { name: 'Endereço da entrega incompleto' }, ESPERA_DA_TELA)).toBeTruthy();
  });
});

describe('ENG-090 · a entrega usa a mesma chave ao tentar de novo', () => {
  it('depois de uma falha de rede, Entregar de novo manda a mesma chave e não cria outra entrega', async () => {
    const memoria = criarCanalDaEntregaEmMemoria();
    let tentativas = 0;
    const canal: CanalDaEntrega = {
      ...memoria,
      entregar: (pedido) => {
        tentativas += 1;
        return tentativas === 1 ? Promise.resolve(falha({ codigo: 'sem_conexao' })) : memoria.entregar(pedido);
      },
    };
    abrirCentral({
      ...SESSAO_DO_CONSULTOR,
      flags: NUCLEO_LIGADO,
      caminho: '/fazendas/fazenda-exemplo/lotacao/entregar/2',
      carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
      canalDaEntrega: canal,
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Entregar v2' }, ESPERA_DA_TELA));
    expect((await screen.findByRole('alert', undefined, ESPERA_DA_TELA)).textContent).toContain('Sem conexão');
    fireEvent.click(screen.getByRole('button', { name: 'Entregar v2' }));

    expect(await screen.findByText('Entregue v2', undefined, ESPERA_DA_TELA)).toBeTruthy();
    expect(memoria.entregas.map(({ entregaId }) => entregaId)).toEqual([CHAVE]);
    expect(tentativas).toBe(2);
  });
});
