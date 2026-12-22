import { describe, expect, it } from 'vitest';
import { linhaSemProblema, textoDasMedidas } from './itensDoRelatorio.ts';
import {
  acaoDeTeste,
  fontesDeTeste,
  fotoDe,
  respondido,
  ULTIMA_ENTREGUE,
  VISITA_DE_TESTE,
} from './relatorioDeTeste.ts';
import { marcaDoConteudo, montarRelatorio, relatorioParaOCliente, situacaoDoResumo } from './relatorioMontado.ts';
import type { RelatorioDaVisita } from './relatorioDaVisitaGuardado.ts';
import { PERGUNTA_SEM_TEXTO, type ItemDoRoteiro } from './roteiroDaVisita.ts';

const GUARDADO: RelatorioDaVisita = {
  id: VISITA_DE_TESTE.id,
  fazendaId: VISITA_DE_TESTE.fazendaId,
  versao: 1,
  resumo: 'Fazenda em ordem.',
  fotos: [],
  atualizadoPor: 'consultor_responsavel',
  atualizadoEm: '2026-12-21T16:00:00Z',
};
const DA_VISITA = { origem: 'visita', origemId: VISITA_DE_TESTE.id } as const;
const estados = (lista: ReadonlyArray<{ readonly id: string; readonly estado: string }>) =>
  lista.map(({ id, estado }) => `${id}:${estado}`);

describe('SAA-267 · placar 11 · o que vimos', () => {
  it('mostra Problema, Atenção e Ok nessa ordem, com a pergunta escrita', () => {
    const { vimos } = montarRelatorio(
      fontesDeTeste([respondido('limpo', 'ok'), respondido('espaco', 'atencao'), respondido('invasoras', 'problema')]),
    );
    expect(vimos.map(({ pergunta }) => pergunta)).toEqual([
      'Pergunta de invasoras',
      'Pergunta de espaco',
      'Pergunta de limpo',
    ]);
  });

  it('escreve medida com unidade, uma por pasto, e o alvo', () => {
    const { vimos } = montarRelatorio(
      fontesDeTeste([
        respondido('espaco', 'atencao', { medidas: [{ pastoId: null, valor: 22.5 }] }),
        respondido('altura', 'ok', {
          medidas: [
            { pastoId: 'p2', valor: 28 },
            { pastoId: 'p7', valor: 19 },
          ],
        }),
      ]),
    );
    expect(vimos.map(textoDasMedidas)).toEqual(['22,5 cm', 'Pasto 2 · 28 cm · Pasto 7 · 19 cm']);
    expect(vimos.map(({ alvo }) => alvo)).toEqual(['Alvo: 30 cm ou mais', null]);
  });

  it('lê os 8 itens antigos do computador e não mostra pergunta sem resposta', () => {
    const antigos: ReadonlyArray<ItemDoRoteiro> = [
      { item: 'Cochos', resposta: 'ok', observacao: '' },
      { item: 'Aguadas', resposta: null, observacao: 'Boia presa' },
      { item: 'Cercas', resposta: null, observacao: '' },
    ];
    const { vimos } = montarRelatorio(fontesDeTeste(antigos, { roteiro: null }));
    expect(vimos.map(({ pergunta, observacao }) => [pergunta, observacao])).toEqual([
      ['Cochos', ''],
      ['Aguadas', 'Boia presa'],
    ]);
  });

  it('nunca mostra o código de pergunta que saiu do roteiro', () => {
    const orfa = respondido('codigo-antigo', 'ok', { item: PERGUNTA_SEM_TEXTO });
    expect(montarRelatorio(fontesDeTeste([orfa])).vimos[0]?.pergunta).toBe(PERGUNTA_SEM_TEXTO);
  });
});

describe('SAA-267 · placar 15 · linha "Sem problema"', () => {
  it('junta só os Ok sem observação e sem foto marcada', () => {
    const fontes = fontesDeTeste(
      [
        respondido('limpo', 'ok'),
        respondido('invasoras', 'ok', { medidas: [{ pastoId: null, valor: 1 }] }),
        respondido('espaco', 'ok', { observacao: 'Reparar depois' }),
        respondido('altura', 'ok'),
      ],
      {
        fotos: [fotoDe('f1', 'altura'), fotoDe('f2', 'limpo')],
        guardado: { ...GUARDADO, fotos: [{ fotoId: 'f1', vai: true }] },
      },
    );
    const cliente = relatorioParaOCliente(montarRelatorio(fontes));
    expect(linhaSemProblema(cliente.semProblema)).toBe('Pergunta de limpo · Pergunta de invasoras: Nível 1');
    expect(cliente.vimos.map(({ itemId }) => itemId)).toEqual(['espaco', 'altura']);
  });
});

describe('SAA-267 · placar 13 · fotos', () => {
  const roteiro = [respondido('limpo', 'ok'), respondido('espaco', 'atencao'), respondido('altura', 'problema')];
  const fotos = [
    fotoDe('ok', 'limpo'),
    fotoDe('atencao', 'espaco'),
    fotoDe('problema', 'altura'),
    fotoDe('painel', null, 'odometro_inicial'),
    fotoDe('painel-com-item', 'altura', 'odometro_final'),
  ];
  const marcadas = (guardado: RelatorioDaVisita | null) =>
    montarRelatorio(fontesDeTeste(roteiro, { fotos, guardado }))
      .vimos.flatMap((item) => item.fotos)
      .map(({ id, vai }) => `${id}:${String(vai)}`);

  it('Atenção e Problema vêm marcadas, Ok desmarcada, painel nunca aparece', () => {
    expect(marcadas(null)).toEqual(['problema:true', 'atencao:true', 'ok:false']);
  });

  it('a escolha do consultor vence o padrão, e o cliente só recebe as marcadas', () => {
    const escolhido = {
      ...GUARDADO,
      fotos: [
        { fotoId: 'ok', vai: true },
        { fotoId: 'problema', vai: false },
        { fotoId: 'painel', vai: true },
      ],
    };
    expect(marcadas(escolhido)).toEqual(['problema:false', 'atencao:true', 'ok:true']);
    const cliente = relatorioParaOCliente(montarRelatorio(fontesDeTeste(roteiro, { fotos, guardado: escolhido })));
    expect(cliente.vimos.flatMap((item) => item.fotos).map(({ id }) => id)).toEqual(['atencao', 'ok']);
  });

  it('avisa as que ainda estão no celular; aparelho antigo não informa e não gera aviso', () => {
    const informada = respondido('limpo', 'ok', { quantidadeDeFotos: 3 });
    const faltam = (itens: ReadonlyArray<ItemDoRoteiro>) =>
      montarRelatorio(fontesDeTeste(itens, { fotos })).fotosNoCelular;
    expect(faltam([informada])).toBe(2);
    expect(faltam([{ ...informada, quantidadeDeFotos: 0 }])).toBe(0);
    expect(faltam([respondido('invasoras', 'ok')])).toBe(0);
  });
});

describe('SAA-267 · placar 11 · combinado e desde a última visita', () => {
  const acoes = [
    acaoDeTeste('nova', DA_VISITA),
    acaoDeTeste('cancelada', { ...DA_VISITA, situacao: 'cancelada' }),
    acaoDeTeste('vencida', { prazo: '2026-12-20' }),
    acaoDeTeste('hoje', { prazo: '2026-12-21' }),
    acaoDeTeste('feita', { situacao: 'feita', prazo: '2026-12-01' }),
    acaoDeTeste('cumprida', { situacao: 'validada', validadaEm: '2026-12-10T10:00:00Z' }),
    acaoDeTeste('de-antes', { situacao: 'validada', validadaEm: '2026-11-20T10:00:00Z' }),
    acaoDeTeste('depois-da-visita', { criadaEm: '2026-12-22T10:00:00Z' }),
  ];

  it('separa o que foi combinado nesta visita do que mudou desde a última entregue', () => {
    const montado = montarRelatorio(fontesDeTeste([], { acoes, ultimaEntregue: ULTIMA_ENTREGUE }));
    expect(estados(montado.combinamos)).toEqual(['nova:aberta']);
    expect(montado.combinamos[0]?.responsavel).toBe('Gerente de Teste');
    expect(estados(montado.desdeAUltima)).toEqual([
      'cumprida:cumprida',
      'feita:feita_a_conferir',
      'hoje:aberta',
      'vencida:vencida',
    ]);
  });

  it('na primeira visita não há o que foi cumprido desde a última', () => {
    const montado = montarRelatorio(fontesDeTeste([], { acoes }));
    expect(montado.temVisitaAnterior).toBe(false);
    expect(estados(montado.desdeAUltima)).not.toContain('cumprida:cumprida');
  });

  it('a visita anterior que não foi entregue conta como anterior, e o que foi cumprido aparece', () => {
    const anterior = { visitaId: 'visita-1', encerradaEm: '2026-11-21T15:00:00Z' };
    const montado = montarRelatorio(fontesDeTeste([], { acoes, anterior }));
    expect(montado.temVisitaAnterior).toBe(true);
    expect(estados(montado.desdeAUltima)).toEqual([
      'cumprida:cumprida',
      'de-antes:cumprida',
      'feita:feita_a_conferir',
      'hoje:aberta',
      'vencida:vencida',
    ]);
  });

  it('com entrega anterior, o que foi cumprido antes dela não volta', () => {
    const anterior = { visitaId: 'visita-sem-entrega', encerradaEm: '2026-12-01T15:00:00Z' };
    const montado = montarRelatorio(fontesDeTeste([], { acoes, anterior, ultimaEntregue: ULTIMA_ENTREGUE }));
    expect(estados(montado.desdeAUltima)).not.toContain('de-antes:cumprida');
  });
});

describe('SAA-267 · placar 12 · resumo para o cliente', () => {
  it('começa com as observações gerais e avisa enquanto for só elas', () => {
    expect(montarRelatorio(fontesDeTeste([])).resumo).toEqual({
      texto: VISITA_DE_TESTE.relatorio,
      situacao: 'so_as_observacoes',
    });
    expect(montarRelatorio(fontesDeTeste([], { guardado: GUARDADO })).resumo).toEqual({
      texto: 'Fazenda em ordem.',
      situacao: 'escrito',
    });
  });

  it('resumo apagado continua apagado, e as observações não voltam por cima', () => {
    const guardado = { ...GUARDADO, resumo: '' };
    expect(montarRelatorio(fontesDeTeste([], { guardado })).resumo).toEqual({ texto: '', situacao: 'vazio' });
  });

  it.each([
    [' \n ', 'vazio'],
    ['Cerca caída.', 'so_as_observacoes'],
    ['Cerca caída. Arrumar já.', 'escrito'],
  ])('classifica %j', (resumo, situacao) => {
    expect(situacaoDoResumo(resumo, VISITA_DE_TESTE.relatorio)).toBe(situacao);
  });
});

describe('SAA-267 · placar 16 · marca do conteúdo', () => {
  const fontes = fontesDeTeste([respondido('limpo', 'ok'), respondido('espaco', 'atencao')], {
    fotos: [fotoDe('f1', 'limpo')],
    acoes: [acaoDeTeste('nova', DA_VISITA)],
  });
  const marca = marcaDoConteudo(fontes);

  it('não muda com a ordem, com o resumo, com a escolha de fotos nem com o andamento das ações', () => {
    const trocada = {
      ...fontes,
      visita: { ...fontes.visita, versao: 9, roteiro: fontes.visita.roteiro.toReversed() },
      acoes: [acaoDeTeste('nova', { ...DA_VISITA, situacao: 'feita' }), acaoDeTeste('outra')],
      guardado: { ...GUARDADO, fotos: [{ fotoId: 'f1', vai: true }] },
    } as const;
    expect(marcaDoConteudo(trocada)).toBe(marca);
  });

  it.each([
    ['resposta', { visita: { ...fontes.visita, roteiro: [respondido('limpo', 'problema')] } }],
    ['observação geral', { visita: { ...fontes.visita, relatorio: 'Outra observação' } }],
    ['foto', { fotos: [...fontes.fotos, fotoDe('f2', 'limpo')] }],
    ['ação da visita', { acoes: [...fontes.acoes, acaoDeTeste('mais', DA_VISITA)] }],
  ])('muda quando chega %s', (_, troca) => {
    expect(marcaDoConteudo({ ...fontes, ...troca })).not.toBe(marca);
  });

  it('muda quando a ação combinada é cancelada, e a que já nasceu cancelada não conta', () => {
    const cancelada = acaoDeTeste('nova', { ...DA_VISITA, situacao: 'cancelada' });
    expect(marcaDoConteudo({ ...fontes, acoes: [cancelada] })).not.toBe(marca);
    const outraCancelada = acaoDeTeste('outra', { ...DA_VISITA, situacao: 'cancelada' });
    expect(marcaDoConteudo({ ...fontes, acoes: [...fontes.acoes, outraCancelada] })).toBe(marca);
  });

  it('foto do painel que chega depois não conta', () => {
    const comPainel = { ...fontes, fotos: [...fontes.fotos, fotoDe('painel', null, 'odometro_final')] };
    expect(marcaDoConteudo(comPainel)).toBe(marca);
  });
});
