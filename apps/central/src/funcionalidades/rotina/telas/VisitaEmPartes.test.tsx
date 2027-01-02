import { falha, sucesso, type AlertaDaFazenda } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { desligarFotosDoNavegador, ligarFotosNoNavegador } from '../testes/navegadorComFotos.ts';
import {
  abrirRotina,
  acaoDeTeste,
  AGENDADA,
  ALTURA_DO_PASTO,
  CM_POR_CABECA,
  CONCLUIDA,
  EM_ANDAMENTO,
  resposta,
  ROTEIRO,
  roteiroDeTeste,
  sairEVoltar,
} from '../testes/visitaDeTeste.ts';

const ALERTA: AlertaDaFazenda = {
  id: 'alerta-1',
  fazendaId: 'fazenda-exemplo',
  versao: 1,
  tipo: 'fazenda_sem_lancamentos',
  gravidade: 'critico',
  titulo: 'Fazenda sem lançamentos',
  detalhe: 'Há 6 dias',
  abertoEm: '2026-12-01T12:00:00Z',
  situacao: 'aberto',
  justificativa: null,
  tratadoPor: null,
  tratadoEm: null,
};
const ENTREGA = {
  entregaId: 'entrega-1',
  visitaId: 'visita-1',
  versao: 1,
  entregueEm: '2026-12-01T20:00:00Z',
  caminho: 'fazenda-exemplo/entrega-1.pdf',
  relatorio: {
    dia: '2026-12-01',
    consultor: 'Renata Alves',
    resumo: 'Aumentar o cocho primeiro.',
    combinamos: [],
    marca: 'a',
    marcaDaEdicao: 'b',
  },
};

async function abaAtiva() {
  await screen.findByRole('tablist', { name: 'Partes da visita' });
  return screen.getByRole('tab', { selected: true }).textContent;
}

beforeEach(() => {
  window.localStorage.clear();
  ligarFotosNoNavegador();
});
afterEach(desligarFotosDoNavegador);

describe('SAA-267 · as três partes da visita', () => {
  it.each([
    [AGENDADA, 'Preparar'],
    [EM_ANDAMENTO, 'Roteiro'],
    [CONCLUIDA, 'Relatório'],
  ])('abre na parte que corresponde à situação', async (visita, parte) => {
    abrirRotina(`/visitas/${visita.id}`, { gestao: { visitas: [visita] } });
    expect(await abaAtiva()).toBe(parte);
  });

  it('com o servidor sem a função nova, a visita e o relatório continuam nas telas de antes', async () => {
    const semFuncao = { lerRelatorioDaVisita: () => Promise.resolve(sucesso(null)) };
    const enviarVisita = () => Promise.resolve(sucesso(null));
    abrirRotina('/visitas/visita-1/relatorio', { canal: { enviarVisita, ...semFuncao } });
    expect(await screen.findByLabelText('Texto do relatório')).toBeTruthy();
    expect(screen.queryByRole('tablist', { name: 'Partes da visita' })).toBeNull();
  });
});

describe('SAA-267 · quando o relatório não abre', () => {
  it('se o relatório falha, pede nova tentativa e não abre o editor antigo por cima', async () => {
    const quebrado = { lerRelatorioDaVisita: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })) };
    const enviarVisita = () => Promise.resolve(sucesso(null));
    abrirRotina('/visitas/visita-1/relatorio', { canal: { enviarVisita, ...quebrado } });
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect(screen.queryByLabelText('Texto do relatório')).toBeNull();
  });
});

describe('SAA-267 · preparar a visita', () => {
  it('mostra a última visita, o combinado e os alertas, e cada linha abre a sua tela', async () => {
    abrirRotina('/visitas/visita-2', {
      gestao: {
        visitas: [CONCLUIDA, AGENDADA],
        alertas: [ALERTA],
        acoes: [
          acaoDeTeste({ id: 'vencida', titulo: 'Arrumar a cerca', prazo: '2026-11-30' }),
          acaoDeTeste({ id: 'aberta', titulo: 'Aumentar o cocho' }),
          acaoDeTeste({
            id: 'validada',
            titulo: 'Trocar a boia',
            situacao: 'validada',
            validadaEm: '2026-12-02T10:00:00Z',
          }),
          acaoDeTeste({ id: 'velha', titulo: 'Ação antiga', situacao: 'validada', validadaEm: '2026-11-01T10:00:00Z' }),
        ],
      },
      relatorios: { entregas: [ENTREGA] },
    });
    expect(await screen.findByText('Aumentar o cocho primeiro.')).toBeTruthy();
    const destino = (nome: RegExp) => screen.getByRole('link', { name: nome }).getAttribute('href');
    expect(destino(/Espaço de cocho.*22,5 cm · Cocho curto.*Problema/)).toBe('/visitas/visita-1/relatorio');
    expect(destino(/Arrumar a cerca.*João Gerente.*Vencida há 2 dias/)).toBe('/acoes?acao=vencida');
    expect(destino(/Fazenda sem lançamentos.*Crítico/)).toBe('/alertas?alerta=alerta-1');
    expect(screen.getByRole('link', { name: /Trocar a boia/ })).toBeTruthy();
    expect(screen.queryByText('Ação antiga')).toBeNull();
    expect(screen.queryByText('Cocho limpo')).toBeNull();
  });

  it('sem visita entregue antes, diz só isso, sem afirmar que é a primeira', async () => {
    abrirRotina('/visitas/visita-2', { gestao: { visitas: [AGENDADA] } });
    expect(await screen.findByText('Nenhuma visita entregue antes desta.')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/primeira visita/i);
  });

  it('com a visita anterior concluída e não entregue, mostra o que foi validado', async () => {
    const validada = { situacao: 'validada', validadaEm: '2026-12-01T18:00:00Z' } as const;
    abrirRotina('/visitas/visita-2', {
      gestao: {
        visitas: [CONCLUIDA, AGENDADA],
        acoes: [acaoDeTeste({ id: 'validada', titulo: 'Trocar a boia', ...validada })],
      },
    });
    expect(await screen.findByRole('link', { name: /Trocar a boia.*Validada/ })).toBeTruthy();
    expect(screen.getByText('Tudo o que foi combinado está cumprido.')).toBeTruthy();
    expect(screen.getByText('Nenhuma visita entregue antes desta.')).toBeTruthy();
  });

  it('com a visita anterior não entregue e sem ação, não diz que nada foi combinado antes', async () => {
    abrirRotina('/visitas/visita-2', { gestao: { visitas: [CONCLUIDA, AGENDADA], acoes: [] } });
    expect(await screen.findByText('Tudo o que foi combinado está cumprido.')).toBeTruthy();
    expect(screen.queryByText('Nada combinado antes.')).toBeNull();
  });

  it('a visita já entregue não aparece como a própria última visita', async () => {
    const aberta = abrirRotina('/visitas/visita-1', {
      gestao: { visitas: [CONCLUIDA, AGENDADA] },
      relatorios: { entregas: [ENTREGA] },
    });
    fireEvent.click(await screen.findByRole('tab', { name: 'Preparar' }));
    expect(await screen.findByText('Nenhuma visita entregue antes desta.')).toBeTruthy();
    await sairEVoltar(aberta, '/visitas/visita-2');
    expect(await screen.findByText('Aumentar o cocho primeiro.')).toBeTruthy();
  });

  it('com tudo cumprido, diz que não ficou nada', async () => {
    abrirRotina('/visitas/visita-2', {
      gestao: { visitas: [CONCLUIDA, AGENDADA] },
      relatorios: { entregas: [ENTREGA] },
    });
    expect(await screen.findByText('Tudo o que foi combinado está cumprido.')).toBeTruthy();
  });

  it('o check-in guarda a versão publicada, e publicar outra não muda a visita começada', async () => {
    const nova = roteiroDeTeste('roteiro-2', [ALTURA_DO_PASTO], '2026-12-10');
    const { casosDeUso } = abrirRotina('/visitas/visita-2', {
      gestao: { visitas: [AGENDADA] },
      relatorios: { roteiros: [ROTEIRO, nova] },
    });
    fireEvent.change(await screen.findByLabelText('Km inicial do veículo'), { target: { value: '100' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
    expect(await screen.findByText('Espaço de cocho')).toBeTruthy();
    const lida = await casosDeUso.gestao.lerVisita('visita-2');
    expect(lida.ok && lida.valor?.roteiroVersaoId).toBe('roteiro-1');
  });
});

describe('SAA-267 · o roteiro publicado no computador', () => {
  it('a visita agendada pela tela não nasce com os itens fixos de antes', async () => {
    const { casosDeUso } = abrirRotina('/agenda', { gestao: { visitas: [] } });
    fireEvent.click(await screen.findByRole('button', { name: '+ Nova visita' }));
    await screen.findByRole('option', { name: 'Fazenda Exemplo' });
    fireEvent.change(screen.getByLabelText('Objetivo'), { target: { value: 'Implantação' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agendar visita' }));
    expect(await screen.findByText('Implantação')).toBeTruthy();
    const lidas = await casosDeUso.gestao.lerVisitas({ inicio: '2026-12-01', fim: '2026-12-31' });
    expect(lidas.ok && lidas.valor.visitas.map(({ roteiro }) => roteiro)).toEqual([[]]);
  });

  it('sem roteiro publicado, avisa e deixa encerrar', async () => {
    abrirRotina('/visitas/visita-1', {
      gestao: { visitas: [{ ...EM_ANDAMENTO, roteiro: [] }] },
      relatorios: { roteiros: [] },
    });
    expect(
      await screen.findByText('Ainda não há roteiro publicado nos Padrões Máxima. Registre observações e fotos.'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Km final do veículo')).toBeTruthy();
  });

  it('mede com vírgula, mostra o alvo, sugere sem impor e guarda a observação do item', async () => {
    const { casosDeUso } = abrirRotina('/visitas/visita-1', {
      gestao: { visitas: [{ ...EM_ANDAMENTO, roteiro: [] }] },
      relatorios: { roteiros: [roteiroDeTeste('roteiro-1', [CM_POR_CABECA])] },
    });
    const medida = await screen.findByLabelText('Valor (cm)');
    expect(screen.getByRole('group', { name: 'Quanto mediu?' })).toBeTruthy();
    expect(screen.getByText('Alvo: 30 cm ou mais')).toBeTruthy();
    fireEvent.change(medida, { target: { value: '22,5' } });
    expect(screen.getByText('Abaixo do alvo')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Gerar ação' })).toBeTruthy();
    const situacoes = within(screen.getByRole('group', { name: 'Resposta de Espaço de cocho' }));
    expect(situacoes.queryByRole('button', { pressed: true })).toBeNull();
    expect(screen.getByRole('button', { name: 'Salvar roteiro' })).toHaveProperty('disabled', true);
    fireEvent.click(situacoes.getByRole('button', { name: 'Problema' }));
    fireEvent.change(screen.getByLabelText('O que você viu (opcional)'), { target: { value: 'Cocho curto' } });
    expect(screen.getByRole('button', { name: 'Salve o roteiro antes de sair' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar roteiro' }));
    await waitFor(async () => {
      const lida = await casosDeUso.gestao.lerVisita('visita-1');
      expect(lida.ok && lida.valor?.roteiro).toMatchObject([
        { resposta: 'problema', observacao: 'Cocho curto', medidas: [{ pastoId: null, valor: 22.5 }] },
      ]);
    });
    expect(await screen.findAllByText('1 de 1')).toHaveLength(2);
  });

  it('aceita uma medida para cada pasto e recusa número mal escrito', async () => {
    const { casosDeUso } = abrirRotina('/visitas/visita-1', {
      gestao: { visitas: [{ ...EM_ANDAMENTO, roteiro: [] }] },
      relatorios: {
        roteiros: [roteiroDeTeste('roteiro-1', [ALTURA_DO_PASTO])],
        pastos: [
          { id: 'p1', nome: 'Mata 1' },
          { id: 'p2', nome: 'Mata 2' },
        ],
      },
    });
    const escolher = async (value: string) => {
      fireEvent.change(await screen.findByLabelText('Medir em qual pasto?'), { target: { value } });
    };
    await escolher('p1');
    await escolher('p2');
    fireEvent.change(screen.getByLabelText('Mata 1 (cm)'), { target: { value: 'vinte' } });
    fireEvent.change(screen.getByLabelText('Mata 2 (cm)'), { target: { value: '31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ok' }));
    expect(screen.getByText('Use só números, com até 2 casas. Exemplo: 22,5')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar roteiro' })).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('Mata 1 (cm)'), { target: { value: '20,5' } });
    expect(screen.queryByText('Abaixo do alvo')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar roteiro' }));
    await waitFor(async () => {
      const lida = await casosDeUso.gestao.lerVisita('visita-1');
      expect(lida.ok && lida.valor?.roteiro[0]?.medidas).toEqual([
        { pastoId: 'p1', valor: 20.5 },
        { pastoId: 'p2', valor: 31 },
      ]);
    });
  });

  it('abrir um item leva o foco ao título dele, e a tela não rouba o foco ao carregar', async () => {
    abrirRotina('/visitas/visita-1', { gestao: { visitas: [EM_ANDAMENTO] } });
    const fechado = await screen.findByRole('button', { name: /Cocho limpo/ });
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(fechado);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Cocho limpo' }));
  });

  it('responder de novo troca a resposta e avisa; o que já estava nos outros itens não muda', async () => {
    const { casosDeUso } = abrirRotina('/visitas/visita-1', { gestao: { visitas: [EM_ANDAMENTO] } });
    fireEvent.click(await screen.findByRole('button', { name: /Cocho limpo/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Atenção' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar roteiro' }));
    expect(await screen.findByText('Resposta trocada. Vale a última.')).toBeTruthy();
    const lida = await casosDeUso.gestao.lerVisita('visita-1');
    const itens = lida.ok
      ? lida.valor?.roteiro.map(({ doCelular, resposta: feita }) => [doCelular?.itemId, feita])
      : [];
    expect(new Map(itens?.map(([id, feita]) => [id, feita]))).toEqual(
      new Map([
        ['cocho', 'atencao'],
        ['espaco', 'problema'],
      ]),
    );
  });

  it('se a gravação falha, a resposta continua na tela', async () => {
    abrirRotina('/visitas/visita-1', {
      gestao: { visitas: [EM_ANDAMENTO] },
      canal: { enviarVisita: () => Promise.resolve({ ok: false, erro: { codigo: 'sem_conexao' } }) },
    });
    fireEvent.click(await screen.findByRole('button', { name: /Cocho limpo/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Atenção' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar roteiro' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Sem sinal');
    expect(screen.getByRole('button', { name: 'Atenção', pressed: true })).toBeTruthy();
  });

  it('a resposta a uma pergunta que não está neste roteiro continua visível', async () => {
    const antiga = resposta('antiga', { item: 'Pergunta antiga', resposta: 'atencao' });
    abrirRotina('/visitas/visita-1', { gestao: { visitas: [{ ...EM_ANDAMENTO, roteiro: [antiga] }] } });
    expect(await screen.findByText('Respondido em outro roteiro')).toBeTruthy();
    expect(screen.getByText('Pergunta antiga')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/GPS e foto do painel/);
  });
});

describe('SAA-267 · a linha do preparo abre só o registro escolhido', () => {
  it('na lista de ações, com saída para ver todas', async () => {
    const acoes = [acaoDeTeste({ id: 'a', titulo: 'Ação A' }), acaoDeTeste({ id: 'b', titulo: 'Ação B' })];
    abrirRotina('/acoes?acao=b', { gestao: { acoes } });
    expect(await screen.findByText('Ação B')).toBeTruthy();
    expect(screen.queryByText('Ação A')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas as ações' }));
    expect(await screen.findByText('Ação A')).toBeTruthy();
  });

  it('na lista de alertas também', async () => {
    abrirRotina('/alertas?alerta=alerta-1', {
      gestao: { alertas: [ALERTA, { ...ALERTA, id: 'alerta-2', titulo: 'Outro alerta' }] },
    });
    expect(await screen.findByText('Fazenda sem lançamentos')).toBeTruthy();
    expect(screen.queryByText('Outro alerta')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todos os alertas' }));
    expect(await screen.findByText('Outro alerta')).toBeTruthy();
  });
});
