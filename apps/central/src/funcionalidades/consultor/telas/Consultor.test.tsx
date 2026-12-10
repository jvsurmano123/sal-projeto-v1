import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { sucesso } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { consultorDeExemplo } from '../../../app/composicaoDeExemplo';
import type { DespesasDoMes } from '../tipos.ts';

configure({ asyncUtilTimeout: 5_000 });

const NADA_GRAVADO = /Exemplo: nada foi gravado/;

const TELAS: ReadonlyArray<readonly [string, string]> = [
  ['/despesas', 'Despesas e km'],
  ['/conhecimento', 'Conhecimento'],
  ['/notificacoes', 'Notificações'],
  ['/previsao-de-nucleo', 'Previsão de núcleo'],
  ['/clientes/novo', 'Novo cliente'],
  ['/implantacao/f1', 'Assistente de implantação'],
  ['/ajuda', 'Ajuda'],
  ['/perfil', 'Perfil e preferências'],
];

async function abrir(caminho: string) {
  const aberto = abrirComoPapel('consultor', caminho, { flags: CENTRAL_COMPLETA });
  await waitFor(() => {
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
  return aberto;
}

function digitar(rotulo: string, valor: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
}

describe('T-107 a T-121 · telas do consultor com dados de exemplo', () => {
  it.each(TELAS)('%s abre com o título "%s" e o selo de exemplo', async (caminho, titulo) => {
    await abrir(caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(screen.getByText('Dados de exemplo')).toBeTruthy();
  });

  it('T-108 · o envio do mês fica desligado enquanto faltar comprovante e diz o que falta', async () => {
    await abrir('/despesas');
    const envio = await screen.findByRole('button', { name: 'Anexe 2 foto(s) para enviar' });
    expect(envio.hasAttribute('disabled')).toBe(true);
  });

  it('T-108 · lançar despesa entra na tabela e avisa que nada foi gravado', async () => {
    await abrir('/despesas');
    fireEvent.click(await screen.findByRole('button', { name: 'Lançar despesa' }));
    digitar('Dia (dd/mm)', '28/11');
    digitar('Valor (R$)', '40');
    const gaveta = within(screen.getByRole('dialog'));
    fireEvent.click(gaveta.getByRole('button', { name: 'Lançar despesa' }));
    expect(await screen.findByText(NADA_GRAVADO)).toBeTruthy();
    expect(screen.getByText('28/11')).toBeTruthy();
  });

  it('T-109 · concluir um módulo atualiza o progresso só na tela', async () => {
    await abrir('/conhecimento');
    fireEvent.click(await screen.findByRole('button', { name: 'Marcar como concluído: Sanitário e mortalidade' }));
    expect(await screen.findByText('3 de 5')).toBeTruthy();
    expect(screen.getByText(NADA_GRAVADO)).toBeTruthy();
  });

  it('T-110 · sem provedor de IA o assistente mostra o estado real de indisponível', async () => {
    await abrir('/assistente');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Indisponível: falta configurar o provedor de IA' }),
    ).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-111 · a busca filtra por texto e mostra o vazio', async () => {
    await abrir('/busca');
    expect(await screen.findByRole('heading', { level: 1, name: 'Busca' })).toBeTruthy();
    digitar('Buscar cliente, fazenda, lote, pasto, entrega ou documento', 'aroeira 3');
    expect(await screen.findByText('Pasto Aroeira 3')).toBeTruthy();
    expect(screen.getByText('Dados de exemplo')).toBeTruthy();
    expect(screen.queryByText('Fazenda Boa Vista')).toBeNull();
    digitar('Buscar cliente, fazenda, lote, pasto, entrega ou documento', 'zzz');
    expect(await screen.findByRole('heading', { name: 'Nada encontrado' })).toBeTruthy();
  });

  it('T-112 · marcar um aviso como lido só vale na tela', async () => {
    await abrir('/notificacoes');
    fireEvent.click(await screen.findByRole('button', { name: /Marcar como lida: 1 conflito/ }));
    expect(await screen.findByText(NADA_GRAVADO)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Marcar como lida: 1 conflito/ })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Todas' }));
    expect(screen.getByText('Lida')).toBeTruthy();
  });

  it('T-113 · a previsão mostra "≈" no total, troca para quilos e marca o cliente sem plano', async () => {
    await abrir('/previsao-de-nucleo');
    expect(await screen.findByText('≈ 1.630')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Quilos' }));
    expect(await screen.findByText('≈ 48.900')).toBeTruthy();
    expect(screen.getByText('sem plano')).toBeTruthy();
  });

  it('T-120 · CNPJ já cadastrado bloqueia o avanço e mostra a saída', async () => {
    await abrir('/clientes/novo');
    digitar('CNPJ', '12.345.678/0001-90');
    expect(await screen.findByText('Já existe um cliente com este CNPJ.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Abrir a carteira' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Documento já cadastrado' }).hasAttribute('disabled')).toBe(true);
  });

  it('T-120 · cliente novo percorre as etapas e a criação avisa que nada foi gravado', async () => {
    await abrir('/clientes/novo');
    digitar('CNPJ', '11.111.111/0001-11');
    digitar('Nome ou razão social', 'Agropecuária Nova');
    fireEvent.click(screen.getByRole('button', { name: 'Avançar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Avançar' }));
    digitar('Nome da fazenda', 'Fazenda Nova');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar fazenda' }));
    fireEvent.click(screen.getByRole('button', { name: 'Avançar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Criar cliente' }));
    expect(await screen.findByText(NADA_GRAVADO)).toBeTruthy();
  });

  it('T-121 · a implantação importa pastos e salva lotes só em exemplo', async () => {
    await abrir('/implantacao/f1');
    for (let passo = 0; passo < 2; passo += 1) fireEvent.click(await screen.findByRole('button', { name: 'Avançar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Importar KML, KMZ ou GeoJSON' }));
    expect(await screen.findByText(NADA_GRAVADO)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Avançar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar mais uma linha' }));
    expect(screen.getByRole('button', { name: 'Salvar todos os lotes (3)' })).toBeTruthy();
  });

  it('T-410 · a ajuda filtra as perguntas', async () => {
    await abrir('/ajuda');
    digitar('Buscar na ajuda', 'recibo');
    expect(await screen.findByText('Preciso de foto do recibo?')).toBeTruthy();
    expect(screen.queryByText('Como faço check-in sem sinal?')).toBeNull();
  });

  it('T-007 · salvar as preferências avisa que nada foi gravado', async () => {
    await abrir('/perfil');
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar preferências' }));
    expect(await screen.findByText(NADA_GRAVADO)).toBeTruthy();
  });

  it('T-008 · sem provedor de IA a tela de agentes mostra o estado real de indisponível', async () => {
    await abrir('/perfil/agentes');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Indisponível: falta configurar o provedor de IA' }),
    ).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('D-963 · a tela de notificações não promete push nem WhatsApp', async () => {
    await abrir('/notificacoes');
    expect(await screen.findByRole('heading', { level: 1, name: 'Notificações' })).toBeTruthy();
    expect(screen.queryByText(/push e WhatsApp/)).toBeNull();
    expect(await screen.findByText('Avisos dentro da Central e por e-mail.')).toBeTruthy();
  });

  it('D-963 · relatório e envio do mês mostram Indisponível', async () => {
    const despesas: DespesasDoMes = {
      origem: 'exemplo',
      mes: 'novembro',
      hoje: '2026-12-02',
      envio: { prazo: '30/11', aprovador: 'Gestor da região', mesAnterior: 'outubro' },
      valorPorKm: 1.2,
      visitas: [],
      lancamentos: [
        { id: 'l1', dia: '28/11', visita: 'Visita', tipo: 'Pedágio', detalhe: '', km: 0, fotos: 1, valor: 40 },
      ],
    };
    abrirComoPapel('consultor', '/despesas', {
      flags: CENTRAL_COMPLETA,
      consultor: {
        ...consultorDeExemplo,
        leitores: {
          ...consultorDeExemplo.leitores,
          lerDespesas: () => Promise.resolve(sucesso(despesas)),
        },
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Relatório de reembolso (PDF)' }));
    expect(await screen.findByText('Indisponível')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Enviar para aprovação' }));
    expect(
      await screen.findByText('Enviar o mês para aprovação ainda não está disponível. Nada é simulado.'),
    ).toBeTruthy();
    expect(screen.queryByText(NADA_GRAVADO)).toBeNull();
  });

  it('D-963 · a implantação não promete funcionar offline nem importar sem sinal', async () => {
    await abrir('/implantacao/f1');
    expect(screen.queryByText(/Funciona sem sinal/)).toBeNull();

    for (let passo = 0; passo < 2; passo += 1) {
      fireEvent.click(await screen.findByRole('button', { name: 'Avançar' }));
    }
    expect(screen.queryByText(/Sem internet, o importado fica guardado/)).toBeNull();

    for (let passo = 2; passo < 7; passo += 1) {
      fireEvent.click(await screen.findByRole('button', { name: 'Avançar' }));
    }
    expect(screen.queryByText(/sem sinal/i)).toBeNull();
  });
});
