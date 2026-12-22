import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { novoItem } from './aparelhoComPendencias.tsx';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from './renderizarNoCampo.tsx';

const BASE = `/campo/${I.fazenda}`;
const AVISO = 'Não deu para guardar no aparelho. Libere espaço e tente de novo.';
const SEM_ESPACO = new Error('QuotaExceededError');

function digitar(rotulo: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
}

function tocar(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

type Formulario = {
  readonly caminho: string;
  readonly pessoa?: { readonly perfil: 'capataz'; readonly retiros: ReadonlyArray<string> };
  readonly pronto: string;
  readonly preencher: () => void;
  readonly salvar: string;
  readonly campo: string;
  readonly valor: string;
};

const FORMULARIOS: ReadonlyArray<Formulario> = [
  {
    caminho: `${BASE}/distribuicao/${I.cochoBuriti}`,
    pessoa: { perfil: 'capataz', retiros: [I.retiroNorte] },
    pronto: 'Quantos sacos colocou no cocho?',
    preencher: () => {
      digitar('Quantos sacos colocou no cocho?', '1');
    },
    salvar: 'Salvar · 1 saco',
    campo: 'Quantos sacos colocou no cocho?',
    valor: '1',
  },
  {
    caminho: `${BASE}/rebanho/morte`,
    pronto: 'Lote',
    preencher: () => {
      digitar('Lote', I.loteGarrotes);
      digitar('Linha da composição', I.linhaGarrotes);
      digitar('Quantas cabeças?', '2');
      fireEvent.click(screen.getByRole('radio', { name: 'Raiva' }));
    },
    salvar: 'Salvar morte',
    campo: 'Quantas cabeças?',
    valor: '2',
  },
  {
    caminho: `${BASE}/estoque/baixa`,
    pronto: 'Quantidade que saiu',
    preencher: () => {
      digitar('Quantidade que saiu', '30');
      digitar(/Motivo/, 'Sacos molhados');
    },
    salvar: 'Salvar baixa',
    campo: 'Quantidade que saiu',
    valor: '30',
  },
];

describe('SAA-263 · aparelho sem espaço ao guardar', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it.each(FORMULARIOS)('$salvar avisa, mantém o digitado e deixa tentar de novo', async (formulario) => {
    const { cofre } = await renderizarNoCampo({ caminho: formulario.caminho, ...formulario.pessoa });
    await screen.findByLabelText(formulario.pronto);
    formulario.preencher();
    vi.spyOn(cofre, 'enfileirar').mockRejectedValueOnce(SEM_ESPACO);
    tocar(formulario.salvar);
    expect(await screen.findByText(AVISO)).toBeTruthy();
    expect(screen.getByLabelText(formulario.campo)).toHaveProperty('value', formulario.valor);
    tocar(formulario.salvar);
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
  });

  it('o comentário da ação avisa, mantém o texto e deixa tentar de novo', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/acoes` });
    fireEvent.click(await screen.findByRole('button', { name: 'Comentar' }));
    digitar('Comentário', 'Falta arame');
    vi.spyOn(cofre, 'enfileirar').mockRejectedValueOnce(SEM_ESPACO);
    tocar('Enviar comentário em Arrumar cerca');
    expect(await screen.findByText(AVISO)).toBeTruthy();
    expect(screen.getByLabelText('Comentário')).toHaveProperty('value', 'Falta arame');
    tocar('Enviar comentário em Arrumar cerca');
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
  });

  it('a correção avisa, mantém o digitado e deixa tentar de novo', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/pendencias` });
    const item = novoItem(
      { situacao: 'recusado' },
      { tipo: 'acao_comentada', payload: { acaoId: I.acao, texto: 'Antes' } },
    );
    await cofre.enfileirar(item);
    fireEvent.click(await screen.findByRole('link', { name: 'Corrigir' }));
    await screen.findByLabelText('Comentário');
    digitar('Comentário', 'Depois');
    vi.spyOn(cofre, 'reabrir').mockRejectedValueOnce(SEM_ESPACO);
    tocar('Salvar correção');
    expect(await screen.findByText(AVISO)).toBeTruthy();
    expect(screen.getByLabelText('Comentário')).toHaveProperty('value', 'Depois');
    tocar('Salvar correção');
    await waitFor(async () => {
      expect((await cofre.lerFila(I.fazenda))[0]).toMatchObject({
        situacao: 'aguardando_envio',
        lancamento: { payload: { texto: 'Depois' } },
      });
    });
  });

  it('a contagem que parou no meio não repete o ajuste que já ficou guardado', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: `${BASE}/estoque/contagem`,
      perfil: 'gerente',
      retiros: [I.retiroNorte],
    });
    await screen.findByRole('region', { name: 'Núcleo' });
    for (const [insumo, contado] of [
      ['Núcleo', '150'],
      ['Vermífugo', '1'],
    ] as const) {
      const linha = within(screen.getByRole('region', { name: insumo }));
      fireEvent.change(linha.getByLabelText('Contado'), { target: { value: contado } });
      fireEvent.change(linha.getByLabelText('Motivo do ajuste'), { target: { value: 'Perda' } });
    }
    const guardar = cofre.enfileirar;
    vi.spyOn(cofre, 'enfileirar').mockImplementationOnce(guardar).mockRejectedValueOnce(SEM_ESPACO);
    const salvar = () => {
      fireEvent.click(screen.getByRole('button', { name: /^Enviar para aprovação/ }));
    };
    salvar();
    expect(await screen.findByText(AVISO)).toBeTruthy();
    salvar();
    expect(await screen.findByText('Enviado para aprovação')).toBeTruthy();
    const fila = await cofre.lerFila(I.fazenda);
    expect(fila.map(({ lancamento }) => lancamento.payload)).toMatchObject([
      { insumoId: I.nucleo, quilosContados: 150 },
      { quilosContados: 1 },
    ]);
  });
});
