import type { FotoPendente, ItemDaFila } from '@central/aplicacao';
import type { FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, lancamentoDeTeste, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { comprimirParaJpeg } from '../componentes/fotoDoCelular.ts';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from './renderizarNoCampo.tsx';

vi.mock('../componentes/fotoDoCelular.ts', () => ({ comprimirParaJpeg: vi.fn() }));

const TRAVADO = { codigo: 'autor_fora_do_aparelho', campo: null };
const ANA = { autorId: 'ana', autorNome: 'Ana' };
const FATO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 6,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

type NovoItem = Omit<ItemDaFila, 'ordem'>;

let sequencia = 0;

function novoItem(ajustes: Partial<Omit<NovoItem, 'lancamento'>> = {}, fato: FatoDoCampo = FATO): NovoItem {
  sequencia += 1;
  const id = `01900000-0000-7000-9100-${String(sequencia).padStart(12, '0')}`;
  return {
    fazendaId: I.fazenda,
    autorId: I.usuario,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode',
    situacao: 'aguardando_envio',
    erro: null,
    enviadoEm: null,
    ...ajustes,
    lancamento: { ...lancamentoDeTeste(fato), id },
  };
}

function novaFoto(eventoId: string, codigo: string | null = null): FotoPendente {
  sequencia += 1;
  return {
    id: `foto-${String(sequencia)}`,
    fazendaId: I.fazenda,
    eventoId,
    jpegBase64: 'AAAA',
    tiradaEm: '2026-12-03T12:00:00.000Z',
    latitude: null,
    longitude: null,
    precisaoM: null,
    situacao: codigo === null ? 'aguardando_envio' : 'falhou',
    erro: codigo === null ? null : { codigo, campo: null },
  };
}

type Aparelho = {
  readonly itens?: ReadonlyArray<NovoItem>;
  readonly fotos?: ReadonlyArray<FotoPendente>;
  readonly pacote?: ReturnType<typeof pacoteDoCampoDeTeste>;
};

async function abrirPendencias({ itens = [], fotos = [], ...resto }: Aparelho) {
  const tela = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias`, ...resto });
  await screen.findByRole('heading', { level: 1, name: 'Pendências de envio' });
  await act(async () => {
    for (const item of itens) await tela.cofre.enfileirar(item);
    for (const foto of fotos) await tela.fotos.cofre.guardar(foto);
  });
  return tela;
}

const secaoDe = (nome: string) => screen.findByRole('region', { name: `Lançamentos de ${nome}` });

beforeEach(() => {
  vi.mocked(comprimirParaJpeg).mockReset();
});

describe('SAA-263 · placar 3 · motivo real do item parado', () => {
  it('F1 e F2 · 2 travados e 1 não travado mostram as duas contagens e a lista com 3', async () => {
    await abrirPendencias({
      itens: [novoItem({ ...ANA, erro: TRAVADO }), novoItem({ ...ANA, erro: TRAVADO }), novoItem(ANA)],
    });
    const secao = await secaoDe('Ana');
    await within(secao).findByText('2 lançamentos de Ana só sobem quando Ana entrar neste aparelho');
    expect(within(secao).getByText('Há 1 lançamento de Ana aguardando envio')).toBeTruthy();
    expect(within(secao).getByText('Com sinal, este aparelho tenta enviar o outro.')).toBeTruthy();
    expect(within(secao).getAllByText('Espera Ana entrar')).toHaveLength(2);
    expect(within(secao).getAllByRole('listitem')).toHaveLength(3);
    expect(secao.textContent).not.toContain('sobem com o envio deste aparelho');
  });

  it('F4 e F7 · o bloco não tem botões e lê contagem, o que fazer, permissão e itens', async () => {
    await abrirPendencias({ itens: [novoItem({ ...ANA, erro: TRAVADO })] });
    const secao = await secaoDe('Ana');
    const ordem = [
      '1 lançamento de Ana só sobe quando Ana entrar neste aparelho',
      'Continuam guardados aqui. Para enviar: com internet, abra o Menu do campo, toque em Sair e peça para Ana entrar com a própria conta.',
      'Só Ana pode corrigir ou descartar.',
      'Espera Ana entrar',
    ].map((texto) => secao.textContent.indexOf(texto));
    expect(ordem.every((posicao) => posicao >= 0)).toBe(true);
    expect([...ordem].sort((um, outro) => um - outro)).toEqual(ordem);
    expect(within(secao).queryAllByRole('button')).toEqual([]);
    expect(within(secao).queryAllByRole('link')).toEqual([]);
  });

  it('F3 · duas pessoas travadas geram dois blocos', async () => {
    await abrirPendencias({
      itens: [novoItem({ ...ANA, erro: TRAVADO }), novoItem({ autorId: 'joao', autorNome: 'João', erro: TRAVADO })],
    });
    expect((await secaoDe('Ana')).textContent).toContain('Espera Ana entrar');
    expect((await secaoDe('João')).textContent).toContain('Espera João entrar');
  });

  it('F5 e F6 · com tudo travado não promete envio sozinho e diz que nada é seu', async () => {
    await abrirPendencias({ itens: [novoItem({ ...ANA, erro: TRAVADO })] });
    expect(await screen.findByText('Tudo guardado neste aparelho.')).toBeTruthy();
    expect(screen.queryByText(/Enviamos sozinhos/)).toBeNull();
    expect(screen.getByRole('heading', { name: 'Nada seu para enviar' })).toBeTruthy();
  });

  it('sem o nome guardado, fala em outra pessoa e em quem lançou', async () => {
    await abrirPendencias({ itens: [novoItem({ autorId: 'antigo', erro: TRAVADO })] });
    const secao = await secaoDe('outra pessoa');
    expect(secao.textContent).toContain('1 lançamento de outra pessoa só sobe quando quem lançou entrar');
    expect(secao.textContent).toContain('Só quem lançou pode corrigir ou descartar.');
  });

  it('R7 · recusa com código desconhecido não mostra o código', async () => {
    await abrirPendencias({
      itens: [novoItem({ situacao: 'recusado', erro: { codigo: 'codigo_que_ninguem_conhece', campo: null } })],
    });
    expect(await screen.findByText('O servidor não aceitou este lançamento. Avise o gerente.')).toBeTruthy();
    expect(document.body.textContent).not.toContain('codigo_que_ninguem_conhece');
  });
});

describe('SAA-263 · placar 9 · marca do que não entrou nos números', () => {
  it('N1 e N8 · só o item próprio fora dos números recebe a marca', async () => {
    const pacote = pacoteDoCampoDeTeste({ versoes: {} });
    const suplementos = pacote.suplementos.map((suplemento) => ({ ...suplemento, sacos: 7 }));
    await abrirPendencias({
      pacote: { ...pacote, suplementos },
      itens: [novoItem(), novoItem(), novoItem({ ...ANA })],
    });
    await secaoDe('Ana');
    expect(await screen.findAllByText('Guardado, mas ainda não entrou nos números. Não lance de novo.')).toHaveLength(
      1,
    );
  });
});

const CASOS_DE_FOTO = [
  ['foto_grande_demais', 'O arquivo ficou grande demais. Tire outra foto para este lançamento.'],
  ['foto_invalida', 'O arquivo está com defeito. Tire outra foto para este lançamento.'],
  ['campo_invalido', 'O arquivo está com defeito. Tire outra foto para este lançamento.'],
] as const;

describe('SAA-263 · placar 5 · foto que não sobe diz o que fazer', () => {
  it.each(CASOS_DE_FOTO)('P1 e P2 · %s vira cartão e não entra na contagem', async (codigo, texto) => {
    const item = novoItem({ situacao: 'aceito' });
    const id = item.lancamento.id;
    await abrirPendencias({ itens: [item], fotos: [novaFoto(id, codigo), novaFoto(id), novaFoto(id)] });
    const lista = await screen.findByRole('list', { name: 'Fotos que não sobem agora' });
    expect(within(lista).getByText('Esta foto não pode ser enviada')).toBeTruthy();
    expect(within(lista).getByText(texto)).toBeTruthy();
    expect(within(lista).getByRole('button', { name: 'Tirar outra foto' }).className).toContain('min-h-14');
    expect(within(lista).getByRole('img').getAttribute('alt')).toMatch(/^Foto de Distribuição/);
    expect(screen.getByRole('heading', { level: 2, name: 'Fotos' }).parentElement?.textContent).toContain(
      '2 fotos aguardando',
    );
  });

  it('P1 · foto de outra pessoa e foto sem lançamento só são mostradas', async () => {
    const daAna = novoItem({ ...ANA, situacao: 'aceito' });
    await abrirPendencias({ itens: [daAna], fotos: [novaFoto(daAna.lancamento.id), novaFoto('sumiu')] });
    const lista = await screen.findByRole('list', { name: 'Fotos que não sobem agora' });
    expect(lista.textContent).toContain('Esta foto só sobe com a conta de Ana');
    expect(lista.textContent).toContain('Com internet, peça para Ana entrar neste aparelho.');
    expect(lista.textContent).toContain('Esta foto ficou sem lançamento');
    expect(within(lista).getByRole('img', { name: 'Foto sem lançamento' })).toBeTruthy();
    expect(within(lista).queryAllByRole('button')).toEqual([]);
  });

  it('falha passageira continua aguardando, com aviso e sem cartão', async () => {
    const item = novoItem({ situacao: 'aceito' });
    await abrirPendencias({ itens: [item], fotos: [novaFoto(item.lancamento.id, 'evento_nao_encontrado')] });
    expect(await screen.findByText('A foto não subiu. Tenta de novo sozinho; você pode tentar agora.')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Fotos que não sobem agora' })).toBeNull();
  });
});

async function comFotoRecusada() {
  const item = novoItem({ situacao: 'aceito' });
  const antiga = novaFoto(item.lancamento.id, 'foto_invalida');
  const tela = await abrirPendencias({ itens: [item], fotos: [antiga] });
  await screen.findByRole('button', { name: 'Tirar outra foto' });
  const entrada = tela.container.querySelector('input[type="file"]');
  if (entrada === null) throw new Error('Cartão sem a câmera.');
  const fotografar = () => {
    fireEvent.change(entrada, { target: { files: [new File(['x'], 'nova.jpg', { type: 'image/jpeg' })] } });
  };
  return { ...tela, item, antiga, fotografar };
}

describe('SAA-263 · placar 6 · troca da foto', () => {
  it('P3 e P4 · a nova entra no mesmo lançamento, a antiga sai e a tela anuncia', async () => {
    vi.mocked(comprimirParaJpeg).mockResolvedValue('BBBB');
    const { cofre, fotos, item, antiga, fotografar } = await comFotoRecusada();
    fotografar();
    expect(await screen.findByText('Foto trocada. Ela sobe no Wi-Fi.')).toBeTruthy();
    expect(fotos.fotos()).toMatchObject([
      { eventoId: item.lancamento.id, jpegBase64: 'BBBB', situacao: 'aguardando_envio' },
    ]);
    expect(fotos.fotos()[0]?.id).not.toBe(antiga.id);
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Tirar outra foto' })).toBeNull();
    });
    expect(document.activeElement?.id).toBe('titulo-tela');
  });

  it('P5 · se a nova não puder ser guardada, avisa e a antiga continua', async () => {
    vi.mocked(comprimirParaJpeg).mockResolvedValue('BBBB');
    const { fotos, antiga, fotografar } = await comFotoRecusada();
    vi.spyOn(fotos.cofre, 'trocar').mockRejectedValue(new Error('sem espaço'));
    fotografar();
    expect(await screen.findByText('Não foi possível guardar a foto. Tente de novo.')).toBeTruthy();
    expect(fotos.fotos()).toEqual([antiga]);
  });
});
