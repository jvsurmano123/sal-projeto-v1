import { describe, expect, it } from 'vitest';
import { codigo, daMaxima, daFazenda, por } from './gestaoDeTeste.ts';
import { ROTEIRO_DE_TESTE, respondido, VISITA_DE_TESTE } from './relatorioDeTeste.ts';
import { comPerguntasEscritas, comUmaRespostaPorPergunta, respostaDoItem } from './roteiroDaVisita.ts';
import { roteiroDaVisita, roteiroRespondido, roteiroVigente } from './roteiroPublicado.ts';
import { decidirVisita, type Visita } from './visita.ts';

const respondidaEm = (em: string, recebidoEm?: string) => ({
  doCelular: { itemId: 'limpo', fotoRef: null, em, ...(recebidoEm === undefined ? {} : { recebidoEm }) },
});
const CEDO = '2026-12-21T12:00:00Z';
const TARDE = '2026-12-21T14:00:00Z';
const AMANHA = '2026-12-22T14:00:00Z';
const CONSULTORA = por(daMaxima('consultor_responsavel'));
const EM_ANDAMENTO: Visita = { ...VISITA_DE_TESTE, situacao: 'em_andamento', checkoutEm: null };

describe('SAA-267 · placar 4 · vale a resposta mais nova', () => {
  it('a de horário mais novo vale, na ordem ou fora de ordem', () => {
    const antiga = respondido('limpo', 'problema', respondidaEm(CEDO));
    const nova = respondido('limpo', 'ok', respondidaEm(TARDE));
    for (const chegada of [
      [antiga, nova],
      [nova, antiga],
    ]) {
      expect(comUmaRespostaPorPergunta(chegada)).toMatchObject([{ resposta: 'ok' }]);
    }
  });

  it('relógio adiantado no celular não vence para sempre: conta a hora em que o servidor recebeu', () => {
    const adiantada = respondido('limpo', 'problema', respondidaEm(AMANHA, CEDO));
    const doComputador = respondido('limpo', 'ok', respondidaEm(TARDE));
    for (const chegada of [
      [adiantada, doComputador],
      [doComputador, adiantada],
    ]) {
      expect(comUmaRespostaPorPergunta(chegada)).toMatchObject([{ resposta: 'ok' }]);
    }
  });

  it('duas do mesmo aparelho recebidas juntas ficam na ordem do aparelho', () => {
    const primeira = respondido('limpo', 'problema', respondidaEm('2026-12-22T10:00:00Z', CEDO));
    const segunda = respondido('limpo', 'ok', respondidaEm('2026-12-22T11:00:00Z', CEDO));
    expect(comUmaRespostaPorPergunta([segunda, primeira])).toMatchObject([{ resposta: 'ok' }]);
  });

  it('o computador grava por item com a hora do servidor e troca a do celular', () => {
    const visita = {
      ...EM_ANDAMENTO,
      roteiro: [respondido('limpo', 'problema', { ...respondidaEm(CEDO), quantidadeDeFotos: 2 })],
    };
    const resposta = { itemId: 'limpo', situacao: 'ok', medidas: [], observacao: ' ' } as const;
    const comando = { tipo: 'responder_itens', respostas: [resposta] } as const;
    const decidido = decidirVisita(visita, comando, { ...CONSULTORA, agora: TARDE });
    const [item] = decidido.ok ? decidido.valor.roteiro : [];
    expect(item === undefined ? null : respostaDoItem(item)).toMatchObject({
      itemId: 'limpo',
      situacao: 'ok',
      observacao: '',
      em: TARDE,
      origem: 'computador',
      quantidadeDeFotos: 2,
    });
  });

  it('só quem fez a visita responde, e só com ela em andamento', () => {
    const comando = { tipo: 'responder_itens', respostas: [] } as const;
    expect(codigo(decidirVisita(EM_ANDAMENTO, comando, por(daMaxima('consultor_secundario'))))).toBe(
      'visita_de_outro_consultor',
    );
    expect(codigo(decidirVisita(EM_ANDAMENTO, comando, por(daFazenda('gerente'))))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirVisita(VISITA_DE_TESTE, comando, CONSULTORA))).toBe('situacao_nao_permite');
  });
});

describe('SAA-267 · placar 6 · observação do item', () => {
  const comTexto = respondido('limpo', 'problema', { ...respondidaEm(CEDO), observacao: 'Sobra velha' });

  it('ausente conserva a anterior; vazia limpa, em qualquer ordem de chegada', () => {
    const ausente = respondido('limpo', 'ok', respondidaEm(TARDE));
    const vazia = { ...ausente, observacaoLimpa: true } as const;
    expect(comUmaRespostaPorPergunta([comTexto, ausente])).toMatchObject([{ observacao: 'Sobra velha' }]);
    expect(comUmaRespostaPorPergunta([comTexto, vazia])).toMatchObject([{ observacao: '', observacaoLimpa: true }]);
    expect(comUmaRespostaPorPergunta([vazia, comTexto])).toMatchObject([{ resposta: 'ok', observacao: '' }]);
  });

  it('a limpeza continua valendo depois de outra resposta sem observação', () => {
    const vazia = respondido('limpo', 'ok', { ...respondidaEm(TARDE), observacaoLimpa: true });
    const depois = respondido('limpo', 'atencao', respondidaEm(AMANHA));
    expect(comUmaRespostaPorPergunta([depois, vazia, comTexto])).toMatchObject([{ observacao: '' }]);
  });

  it('medida ausente conserva; lista vazia limpa', () => {
    const medida = respondido('limpo', 'ok', { ...respondidaEm(CEDO), medidas: [{ pastoId: null, valor: 20 }] });
    const ausente = respondido('limpo', 'ok', respondidaEm(TARDE));
    expect(comUmaRespostaPorPergunta([medida, ausente])).toMatchObject([{ medidas: [{ valor: 20 }] }]);
    expect(comUmaRespostaPorPergunta([medida, { ...ausente, medidas: [] }])).toMatchObject([{ medidas: [] }]);
  });
});

describe('SAA-267 · placar 3 · versão do roteiro fixada na visita', () => {
  const [secao] = ROTEIRO_DE_TESTE.conteudo.secoes;
  const NOVO = {
    ...ROTEIRO_DE_TESTE,
    versaoId: 'versao-2',
    numero: 2,
    valeDesde: Date.parse(CEDO) - 1,
    conteudo: { ...ROTEIRO_DE_TESTE.conteudo, secoes: secao === undefined ? [] : [{ ...secao, itens: [] }] },
  };
  const PUBLICADOS = [ROTEIRO_DE_TESTE, NOVO];

  it('a chegada fixa a versão, e ela não muda mais', () => {
    const agendada: Visita = { ...EM_ANDAMENTO, situacao: 'agendada', roteiroVersaoId: null };
    const chegar = (visita: Visita, roteiroVersaoId?: string) =>
      decidirVisita(visita, { tipo: 'fazer_checkin', kmInicial: 1, roteiroVersaoId }, CONSULTORA);
    expect(chegar(agendada, 'versao-1')).toMatchObject({ valor: { roteiroVersaoId: 'versao-1' } });
    expect(chegar({ ...agendada, roteiroVersaoId: 'versao-1' }, 'versao-2')).toMatchObject({
      valor: { roteiroVersaoId: 'versao-1' },
    });
    expect(chegar({ ...agendada, roteiroVersaoId: undefined }).ok).toBe(true);
  });

  it('publicar roteiro novo não troca o da visita começada', () => {
    expect(roteiroDaVisita(EM_ANDAMENTO, PUBLICADOS, Date.parse(AMANHA))?.versaoId).toBe('versao-1');
  });

  it('visita antiga, sem versão gravada, usa a que valia quando começou', () => {
    const antiga = { ...EM_ANDAMENTO, roteiroVersaoId: null, checkinEm: '2026-12-01T12:00:00Z' };
    expect(roteiroDaVisita(antiga, PUBLICADOS, Date.parse(AMANHA))?.versaoId).toBe('versao-1');
    const agendada = { roteiro: [], checkinEm: null };
    expect(roteiroDaVisita(agendada, PUBLICADOS, Date.parse(AMANHA))?.versaoId).toBe('versao-2');
  });

  it('sem roteiro publicado não há perguntas, e nada respondido se perde', () => {
    expect(roteiroVigente([], 0)).toBeNull();
    const lido = roteiroRespondido([respondido('limpo', 'ok')], null);
    expect(lido.perguntas).toEqual([]);
    expect(lido.foraDoRoteiro).toHaveLength(1);
  });

  it('o texto da pergunta sai da versão fixada', () => {
    const versoes = [
      { versaoId: 'v1', valeDesde: 0, perguntas: new Map([['limpo', 'Texto da 1']]) },
      { versaoId: 'v2', valeDesde: 1, perguntas: new Map([['limpo', 'Texto da 2']]) },
    ];
    const roteiro = [respondido('limpo', 'ok')];
    expect(comPerguntasEscritas(roteiro, versoes, 'v1')).toMatchObject([{ item: 'Texto da 1' }]);
    expect(comPerguntasEscritas(roteiro, versoes)).toMatchObject([{ item: 'Texto da 2' }]);
  });
});
