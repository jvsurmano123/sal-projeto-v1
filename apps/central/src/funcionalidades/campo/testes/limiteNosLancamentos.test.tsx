import type { CofreDoCampo } from '@central/aplicacao';
import { esquemaDoLancamentoDoCampo } from '@central/contratos';
import type { PerfilDaFazenda, UsuarioParaAutorizar } from '@central/dominio';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LIMITE_DO_TEXTO } from '../componentes/limiteDoTexto.ts';
import { ResultadoDaTransferencia } from '../modulos/rebanho/transferencia/ResultadoDaTransferencia.tsx';
import { CaixaDeTexto } from '../modulos/rotina/compartilhado/CaixaDeTexto.tsx';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from './renderizarNoCampo.tsx';

const PASSOU = 'Passou 12 letras do limite de 2.000. Encurte para salvar.';
const VISITA = '01900000-0000-7000-9200-000000000001';

const CONSULTOR: UsuarioParaAutorizar = {
  id: I.usuario,
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: ['consultor'],
};

const campo = (rotulo: string | RegExp) => screen.getByLabelText<HTMLInputElement>(rotulo);
const preencher = (rotulo: string | RegExp, valor: string) =>
  fireEvent.change(campo(rotulo), { target: { value: valor } });
const clicar = (nome: string) => fireEvent.click(screen.getByRole('button', { name: nome }));
const escolher = (nome: string | RegExp) => fireEvent.click(screen.getByRole('radio', { name: nome }));

type Caso = {
  readonly tela: string;
  readonly caminho: string;
  readonly texto: string | RegExp;
  readonly salvar: string;
  readonly preparar: () => void;
  readonly perfil?: PerfilDaFazenda;
  readonly usuario?: UsuarioParaAutorizar;
  readonly retiros?: ReadonlyArray<string>;
};

function prepararMorte() {
  preencher('Lote', I.loteGarrotes);
  preencher('Linha da composição', I.linhaGarrotes);
  preencher('Quantas cabeças?', '1');
  escolher('Outra (descrever)');
  preencher('Descreva a causa', 'Picada de cobra');
}

function prepararCompra() {
  fireEvent.click(screen.getByRole('tab', { name: 'Compra' }));
  preencher('Pasto de destino', I.pastoIpe);
  preencher('Nome do lote novo', 'Compra Dez');
  preencher('Categoria', I.garrote);
  preencher('Quantos chegaram', '8');
  preencher('Idade média', '18');
}

const morte = { caminho: 'rebanho/morte', salvar: 'Salvar morte', preparar: prepararMorte };
const compra = { caminho: 'rebanho/compra-venda-abate', salvar: 'Salvar compra', preparar: prepararCompra };
const avaliacao = {
  caminho: 'pasto/avaliacao',
  salvar: 'Salvar avaliação',
  preparar: () => preencher('Pasto', I.pastoBuriti),
};

const CASOS: ReadonlyArray<Caso> = [
  {
    tela: 'distribuição',
    caminho: `distribuicao/${I.cochoBuriti}`,
    perfil: 'capataz',
    retiros: [I.retiroNorte],
    texto: /^Observação/,
    salvar: 'Salvar · 1 saco',
    preparar: () => {
      clicar('Mais um saco');
    },
  },
  {
    tela: 'batida',
    caminho: 'batida',
    texto: /^Observação/,
    salvar: 'Registrar 1 saco',
    preparar: () => preencher('Quantos sacos vai fabricar?', '1'),
  },
  {
    tela: 'entrada',
    caminho: 'estoque',
    texto: /^Observação/,
    salvar: 'Salvar entrada',
    preparar: () => preencher('Quantidade recebida', '1'),
  },
  {
    tela: 'baixa',
    caminho: 'estoque/baixa',
    texto: /^Motivo/,
    salvar: 'Salvar baixa',
    preparar: () => preencher('Quantidade que saiu', '1'),
  },
  {
    tela: 'contagem',
    caminho: 'estoque/contagem',
    texto: 'Motivo do ajuste',
    salvar: 'Salvar contagem · 1 ajuste · −50,0 kg',
    preparar: () => {
      const [contado] = screen.getAllByLabelText('Contado');
      if (contado !== undefined) fireEvent.change(contado, { target: { value: '150' } });
    },
  },
  {
    tela: 'comentário',
    caminho: 'acoes',
    texto: 'Comentário',
    salvar: 'Enviar comentário em Arrumar cerca',
    preparar: () => {
      clicar('Comentar');
    },
  },
  {
    tela: 'vedação',
    caminho: 'pasto/vedacao',
    usuario: CONSULTOR,
    texto: 'Qual motivo?',
    salvar: 'Salvar vedação',
    preparar: () => {
      preencher('Pasto', I.pastoBuriti);
      preencher('Começa', '2026-12-10');
      preencher('Termina', '2026-12-20');
      escolher('Outro');
    },
  },
  { ...avaliacao, tela: 'avaliação · capim', texto: 'Capim' },
  { ...avaliacao, tela: 'avaliação · tipo de invasoras', texto: 'Tipo de invasoras' },
  { ...avaliacao, tela: 'avaliação · quais invasoras', texto: 'Quais invasoras' },
  { ...avaliacao, tela: 'avaliação · agricultura', texto: 'Área de agricultura? Qual cultura' },
  {
    tela: 'nascimento',
    caminho: 'rebanho/nascimento',
    texto: /^Observações/,
    salvar: 'Salvar · 1 bezerro',
    preparar: () => {
      preencher('Lote das mães', I.loteVacas);
      preencher('Quantidade da linha 1', '1');
    },
  },
  { ...morte, tela: 'morte · causa', texto: 'Descreva a causa' },
  { ...morte, tela: 'morte · observação', texto: /^Observações/ },
  { ...compra, tela: 'compra · nome do lote', texto: 'Nome do lote novo' },
  { ...compra, tela: 'compra · GTA', texto: 'GTA (opcional)' },
  {
    tela: 'venda · GTA',
    caminho: 'rebanho/compra-venda-abate',
    texto: 'GTA (opcional)',
    salvar: 'Salvar venda',
    preparar: () => {
      preencher('Lote', I.loteGarrotes);
      preencher('Garrote Nelore · há 100 cab', '1');
    },
  },
  {
    tela: 'desmama · nome do lote',
    caminho: 'rebanho/desmama',
    texto: 'Nome do lote novo',
    salvar: 'Salvar · 1 cab',
    preparar: () => {
      escolher('Desmama');
      preencher('Lote', I.loteGarrotes);
      preencher('Linha do lote', I.linhaGarrotes);
      preencher('Quantos mudam', '1');
      const [, categoria] = campo('Categoria nova').querySelectorAll('option');
      preencher('Categoria nova', categoria?.value ?? '');
      preencher('Para qual lote vão?', '__novo__');
    },
  },
];

async function semLancamento(cofre: CofreDoCampo) {
  await Promise.resolve();
  expect(await cofre.lerFila(I.fazenda)).toHaveLength(0);
}

describe('SAA-263 · o texto longo é barrado antes de virar recusa', () => {
  it.each(CASOS)('$tela', async ({ caminho, texto, salvar, preparar, perfil = 'admin', usuario, retiros }) => {
    const { cofre } = await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/${caminho}`,
      perfil,
      ...(usuario === undefined ? {} : { usuario }),
      ...(retiros === undefined ? {} : { retiros }),
    });
    await screen.findByRole('heading', { level: 1 });
    await waitFor(preparar);
    const longo = 'a'.repeat(LIMITE_DO_TEXTO + 12);
    preencher(texto, longo);
    expect(campo(texto).value).toBe(longo);
    expect(campo(texto).getAttribute('aria-invalid')).toBe('true');
    expect(campo(texto).getAttribute('aria-describedby')).toContain(screen.getByText(PASSOU).id);
    fireEvent.click(screen.getByText('Encurte o texto'));
    await semLancamento(cofre);
    preencher(texto, 'a'.repeat(LIMITE_DO_TEXTO));
    expect(screen.queryByText(PASSOU)).toBeNull();
    clicar(salvar);
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
    const [item] = await cofre.lerFila(I.fazenda);
    expect(esquemaDoLancamentoDoCampo.safeParse(item?.lancamento).success).toBe(true);
  });

  it('transferência: o nome do lote no destino', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/rebanho/transferencia`, perfil: 'admin' });
    fireEvent.click(await screen.findByRole('radio', { name: /Garrotes · 100 cab/ }));
    clicar('Continuar');
    escolher(/Dividir entre vários pastos/);
    preencher('Pasto do destino 1', I.pastoIpe);
    preencher('Quantos vão para o destino 1', '10');
    preencher('Nome do lote no destino', 'a'.repeat(LIMITE_DO_TEXTO + 12));
    expect(screen.getByText(PASSOU)).toBeTruthy();
    clicar('Encurte o texto');
    expect(screen.getByLabelText('Nome do lote no destino')).toBeTruthy();
    preencher('Nome do lote no destino', 'a'.repeat(LIMITE_DO_TEXTO));
    expect(screen.getByRole('button', { name: 'Revisar transferência' })).toBeTruthy();
  });

  it('batida: a ficha em PDF também espera o texto caber', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/batida`, perfil: 'admin', online: true });
    fireEvent.change(await screen.findByLabelText('Quantos sacos vai fabricar?'), { target: { value: '1' } });
    const ficha = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Ficha da batida em PDF' });
    expect(ficha().disabled).toBe(false);
    preencher(/^Observação/, 'a'.repeat(LIMITE_DO_TEXTO + 1));
    expect(ficha().disabled).toBe(true);
  });
});

describe('SAA-263 · texto da visita', () => {
  it('sem limite no contrato, a caixa não marca erro', () => {
    render(<CaixaDeTexto rotulo="Observação" limite="sem_limite" valor={'a'.repeat(3000)} aoMudar={vi.fn()} />);
    expect(campo('Observação').getAttribute('aria-invalid')).toBeNull();
    expect(screen.queryByText(/do limite de/)).toBeNull();
  });
});

describe('SAA-263 · transferência em revisão', () => {
  it('não culpa outro celular', () => {
    const nada = vi.fn();
    render(
      <ResultadoDaTransferencia
        salvo={{ id: VISITA, decisao: 'pode' }}
        erro={null}
        online
        situacao="em_revisao"
        resumo=""
        aoCorrigir={nada}
        aoNova={nada}
        aoConcluir={nada}
        aoPendencias={nada}
      />,
    );
    expect(screen.getByRole('status').textContent).toContain('O admin ou o consultor vai decidir.');
    expect(screen.queryByText(/Outro celular/)).toBeNull();
  });
});
