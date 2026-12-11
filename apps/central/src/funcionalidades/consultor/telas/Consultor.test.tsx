import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { sucesso } from '@central/dominio';
import { describe, expect, it, vi } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { consultorDeExemplo } from '../../../app/composicaoDeExemplo';
import type { ConsultorReal } from '../portas.ts';
import type { DespesasDoMes } from '../tipos.ts';

vi.mock('../../campo/componentes/fotoDoCelular.ts', () => ({
  comprimirParaJpeg: () => Promise.resolve('UkVDSUJP'),
}));

configure({ asyncUtilTimeout: 5_000 });

const NADA_GRAVADO = /[Ee]xemplo: nada foi gravado/;

const EXEMPLO_DE_DESPESAS: DespesasDoMes = {
  origem: 'exemplo',
  mes: 'novembro 2026',
  mesIso: '2026-11-01',
  hoje: '2026-11-30',
  envio: { situacao: 'aberto', enviadoEm: null },
  valorPorKm: 1.1,
  visitas: [
    {
      id: 'v1',
      rotulo: 'Fazenda Boa Vista · 27/11',
      dia: '2026-11-27',
      clienteId: 'c-santa-luzia',
      cliente: 'Agropecuária Santa Luzia',
      km: 172,
      fotoCaminho: null,
    },
  ],
  clientes: [{ id: 'c-santa-luzia', nome: 'Agropecuária Santa Luzia' }],
  lancamentos: [
    {
      id: 'd4',
      dia: '24/11',
      diaIso: '2026-11-24',
      visitaId: null,
      visita: 'Sem visita',
      tipo: 'Alimentação',
      categoria: 'alimentacao',
      detalhe: 'Almoço',
      km: 0,
      fotos: 1,
      valor: 86.5,
      situacao: 'enviada',
      motivo: null,
      fotoRef: 'despesa/d4/foto.jpg',
      semComprovante: false,
      motivoSemComprovante: null,
      repassar: true,
      valorPorKm: null,
      motivoDoAjuste: null,
      partes: [],
    },
    {
      id: 'd3',
      dia: '24/11',
      diaIso: '2026-11-24',
      visitaId: null,
      visita: 'Sem visita',
      tipo: 'Hospedagem',
      categoria: 'hospedagem',
      detalhe: 'Hotel',
      km: 0,
      fotos: 0,
      valor: 210,
      situacao: 'recusada',
      motivo: 'Anexe a nota fiscal do hotel.',
      fotoRef: null,
      semComprovante: true,
      motivoSemComprovante: 'O hotel não emitiu nota.',
      repassar: true,
      valorPorKm: null,
      motivoDoAjuste: null,
      partes: [],
    },
    {
      id: 'd1',
      dia: '27/11',
      diaIso: '2026-11-27',
      visitaId: 'v1',
      visita: 'Fazenda Boa Vista · 27/11',
      tipo: 'Km (odômetro)',
      categoria: 'km',
      detalhe: '84.212 → 84.384',
      km: 172,
      fotos: 1,
      valor: 189.2,
      situacao: 'lancada',
      motivo: null,
      fotoRef: 'despesa/d1/foto.jpg',
      semComprovante: false,
      motivoSemComprovante: null,
      repassar: true,
      valorPorKm: 1.1,
      motivoDoAjuste: null,
      partes: [],
    },
    {
      id: 'd2',
      dia: '27/11',
      diaIso: '2026-11-27',
      visitaId: 'v1',
      visita: 'Fazenda Boa Vista · 27/11',
      tipo: 'Pedágio',
      categoria: 'pedagio',
      detalhe: 'BR-158',
      km: 0,
      fotos: 1,
      valor: 23.4,
      situacao: 'lancada',
      motivo: null,
      fotoRef: 'despesa/d2/foto.jpg',
      semComprovante: false,
      motivoSemComprovante: null,
      repassar: true,
      valorPorKm: null,
      motivoDoAjuste: null,
      partes: [],
    },
    {
      id: 'd5',
      dia: '17/11',
      diaIso: '2026-11-17',
      visitaId: null,
      visita: 'Sem visita',
      tipo: 'Km (odômetro)',
      categoria: 'km',
      detalhe: '83.610 → 83.846',
      km: 236,
      fotos: 0,
      valor: 259.6,
      situacao: 'lancada',
      motivo: null,
      fotoRef: null,
      semComprovante: false,
      motivoSemComprovante: null,
      repassar: true,
      valorPorKm: 1.1,
      motivoDoAjuste: null,
      partes: [],
    },
    {
      id: 'd6',
      dia: '17/11',
      diaIso: '2026-11-17',
      visitaId: null,
      visita: 'Sem visita',
      tipo: 'Hospedagem',
      categoria: 'hospedagem',
      detalhe: 'Pernoite',
      km: 0,
      fotos: 0,
      valor: 120,
      situacao: 'lancada',
      motivo: null,
      fotoRef: null,
      semComprovante: false,
      motivoSemComprovante: null,
      repassar: true,
      valorPorKm: null,
      motivoDoAjuste: null,
      partes: [],
    },
  ],
  totais: {
    km: 408,
    valor: 678.7,
    semComprovante: 1,
    repassado: 678.7,
    absorvido: 0,
    aprovado: 0,
  },
};

function despesasCom(campos: Partial<DespesasDoMes>): DespesasDoMes {
  return { ...EXEMPLO_DE_DESPESAS, ...campos };
}

function consultorComLeitor(despesas: DespesasDoMes, comandos: Partial<ConsultorReal['comandos']> = {}): ConsultorReal {
  return {
    leitores: { ...consultorDeExemplo.leitores, lerDespesas: () => Promise.resolve(sucesso(despesas)) },
    comandos: { ...consultorDeExemplo.comandos, ...comandos },
  };
}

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

  it('T-108 · envio do mês e PDF chamam o servidor, sem simular arquivo', async () => {
    const semPendencia = despesasCom({
      lancamentos: EXEMPLO_DE_DESPESAS.lancamentos.filter(({ id }) => id !== 'd6'),
    });
    abrirComoPapel('consultor', '/despesas', {
      flags: CENTRAL_COMPLETA,
      consultor: consultorComLeitor(semPendencia),
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Relatório de reembolso (PDF)' }));
    expect((await screen.findAllByText(NADA_GRAVADO)).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Enviar para aprovação' }));
    expect((await screen.findAllByText(NADA_GRAVADO)).length).toBeGreaterThan(0);
  });

  it('T-108 · o PDF gerado abre pela URL assinada', async () => {
    const semPendencia = despesasCom({
      lancamentos: EXEMPLO_DE_DESPESAS.lancamentos.filter(({ id }) => id !== 'd6'),
    });
    abrirComoPapel('consultor', '/despesas', {
      flags: CENTRAL_COMPLETA,
      consultor: consultorComLeitor(semPendencia, {
        gerarRelatorioDeReembolso: () =>
          Promise.resolve(sucesso({ url: 'https://central.test/reembolso.pdf', competencia: '2026-11-01' })),
      }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Relatório de reembolso (PDF)' }));
    const link = await screen.findByRole('link', { name: 'Abrir o PDF de novembro de 2026' });
    expect(link.getAttribute('href')).toBe('https://central.test/reembolso.pdf');
  });

  it('T-108 · enviar o mês grava pelo servidor', async () => {
    const semPendencia = despesasCom({
      lancamentos: EXEMPLO_DE_DESPESAS.lancamentos.filter(({ id }) => id !== 'd6'),
    });
    abrirComoPapel('consultor', '/despesas', {
      flags: CENTRAL_COMPLETA,
      consultor: consultorComLeitor(semPendencia, {
        enviarMesDasDespesas: () => Promise.resolve(sucesso(null)),
      }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Enviar para aprovação' }));
    expect(await screen.findByText('Gravado.')).toBeTruthy();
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

describe('T-108 · despesas e km do consultor', () => {
  it('T-108 · o envio do mês fica desligado enquanto faltar comprovante e diz o que falta', async () => {
    await abrir('/despesas');
    const envio = await screen.findByRole('button', { name: 'Anexe 1 foto(s) para enviar' });
    expect(envio.hasAttribute('disabled')).toBe(true);
  });

  it('T-108 · lançar despesa sem comprovante exige o motivo antes de gravar', async () => {
    await abrir('/despesas');
    fireEvent.click(await screen.findByRole('button', { name: 'Lançar despesa' }));
    digitar('Dia (dd/mm)', '28/11');
    digitar('Valor (R$)', '40');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sem comprovante' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lançar despesa' }));
    expect(await screen.findByText('Explique por que não há comprovante.')).toBeTruthy();
  });

  it('T-108 · com motivo, o lançamento chama o servidor e avisa que nada foi gravado no exemplo', async () => {
    await abrir('/despesas');
    fireEvent.click(await screen.findByRole('button', { name: 'Lançar despesa' }));
    digitar('Dia (dd/mm)', '28/11');
    digitar('Valor (R$)', '40');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sem comprovante' }));
    digitar('Por que não há comprovante', 'O pedágio não emitiu recibo.');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lançar despesa' }));
    expect((await screen.findAllByText(NADA_GRAVADO)).length).toBeGreaterThan(0);
  });

  it('T-108 · o km vem da visita do dia com o valor por km padrão', async () => {
    await abrir('/despesas');
    fireEvent.click(await screen.findByRole('button', { name: 'Lançar despesa' }));
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'Km (odômetro)' } });
    fireEvent.change(screen.getByLabelText('Visita'), { target: { value: 'v1' } });
    expect(screen.getByLabelText('Km rodados (odômetro)')).toHaveProperty('value', '172');
    expect(await screen.findByText(/Km × valor por km = R\$\s?189,20/)).toBeTruthy();
    expect(screen.getByText('Sem foto do odômetro nesta visita.')).toBeTruthy();
  });

  it('T-108 · o rateio sugerido divide pelos clientes do dia e precisa fechar com o valor', async () => {
    const doisClientes = despesasCom({
      visitas: [
        ...EXEMPLO_DE_DESPESAS.visitas,
        {
          id: 'v3',
          rotulo: 'Sítio Boa Vista · 27/11',
          dia: '2026-11-27',
          clienteId: 'c-boa-vista',
          cliente: 'Pecuária Boa Vista',
          km: 40,
          fotoCaminho: null,
        },
      ],
      clientes: [...EXEMPLO_DE_DESPESAS.clientes, { id: 'c-boa-vista', nome: 'Pecuária Boa Vista' }],
    });
    abrirComoPapel('consultor', '/despesas', {
      flags: CENTRAL_COMPLETA,
      consultor: consultorComLeitor(doisClientes),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Lançar despesa' }));
    digitar('Dia (dd/mm)', '27/11');
    digitar('Valor (R$)', '40');
    fireEvent.click(screen.getByRole('button', { name: 'Dividir entre os clientes do dia' }));
    const partes = screen.getAllByLabelText('Parte (R$)');
    expect(partes).toHaveLength(2);
    const primeira = partes[0];
    const segunda = partes[1];
    if (primeira === undefined || segunda === undefined) throw new Error('faltou parte do rateio');
    expect(primeira).toHaveProperty('value', '20,00');
    expect(segunda).toHaveProperty('value', '20,00');
    fireEvent.change(primeira, { target: { value: '10' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sem comprovante' }));
    digitar('Por que não há comprovante', 'Sem recibo.');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lançar despesa' }));
    expect(await screen.findByText('As partes precisam somar o valor da despesa.')).toBeTruthy();
  });

  it('T-108 · a foto do recibo sobe antes da despesa e o caminho guardado vai no lançamento', async () => {
    const anexos: { readonly despesaId: string; readonly jpegBase64: string }[] = [];
    const lancamentos: unknown[] = [];
    abrirComoPapel('consultor', '/despesas', {
      flags: CENTRAL_COMPLETA,
      consultor: consultorComLeitor(EXEMPLO_DE_DESPESAS, {
        enviarAnexoDaDespesa: (anexo) => {
          anexos.push(anexo);
          return Promise.resolve(
            sucesso({ caminho: `despesa/${anexo.despesaId}/recibo.jpg`, repeticao: 'primeira_vez' }),
          );
        },
        enviarDespesa: (pedido) => {
          lancamentos.push(pedido.comando);
          return Promise.resolve(sucesso(null));
        },
      }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Lançar despesa' }));
    digitar('Dia (dd/mm)', '28/11');
    digitar('Valor (R$)', '40');
    const dialogo = screen.getByRole('dialog');
    const arquivo = dialogo.querySelector('input[type="file"]');
    if (arquivo === null) throw new Error('faltou o campo da foto do recibo');
    fireEvent.change(arquivo, { target: { files: [new File(['recibo'], 'recibo.jpg', { type: 'image/jpeg' })] } });
    expect(await within(dialogo).findByAltText('Foto do lançamento')).toBeTruthy();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Lançar despesa' }));
    await waitFor(() => {
      expect(lancamentos).toHaveLength(1);
    });
    expect(anexos.map(({ jpegBase64 }) => jpegBase64)).toEqual(['UkVDSUJP']);
    const [anexo] = anexos;
    expect(lancamentos[0]).toMatchObject({
      tipo: 'lancar',
      despesa: { fotoRef: `despesa/${anexo?.despesaId ?? ''}/recibo.jpg` },
    });
  });

  it('T-108 · despesa recusada mostra o motivo e fica fora do total', async () => {
    await abrir('/despesas');
    expect(await screen.findByText('Anexe a nota fiscal do hotel.')).toBeTruthy();
    expect(screen.getAllByText(/R\$\s?678,70/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/R\$\s?888,70/)).toBeNull();
  });

  it('T-108 · mês enviado trava o lançamento', async () => {
    const enviada = despesasCom({ envio: { situacao: 'enviado', enviadoEm: '2026-11-30T12:00:00Z' } });
    abrirComoPapel('consultor', '/despesas', {
      flags: CENTRAL_COMPLETA,
      consultor: consultorComLeitor(enviada),
    });
    expect((await screen.findByRole('button', { name: 'Lançar despesa' })).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Mês enviado' }).hasAttribute('disabled')).toBe(true);
  });
});
