import { esquemaDaLinhaDoAlerta } from '@central/contratos';
import { describe, expect, it } from 'vitest';
import { carteiraLiberadaDaEquipeMaxima, falhaDoCodigoDaGestao } from './canalDaGestaoSupabase.ts';
import { contratosComValor, lerLinhas, lerLinhasDosAlertas } from './leitorDaGestaoSupabase.ts';

const LINHA_DO_ALERTA = {
  id: 'alerta-1',
  fazenda_id: 'fazenda-1',
  versao: 1,
  tipo: 'fazenda_sem_lancamentos',
  gravidade: 'atencao',
  titulo: 'Sem lançamentos',
  detalhe: '',
  aberto_em: '2026-12-01T00:00:00Z',
  situacao: 'aberto',
  justificativa: null,
  tratado_por: null,
  tratado_em: null,
};

describe('D-625 · valor do contrato lido do banco', () => {
  const contrato = {
    id: 'contrato-1',
    clienteId: 'cliente-1',
    versao: 2,
    inicio: '2026-01-01',
    fim: '2026-12-31',
    renovacao: 'manual',
    fazendas: [],
    situacao: 'vigente',
  } as const;

  it('a mensalidade vem do valor mais recente', () => {
    const valores = [1, 2].map((versao) => ({
      contrato_id: 'contrato-1',
      contrato_versao: versao,
      mensalidade: versao * 100,
      vigente_desde: null,
    }));
    expect(contratosComValor([contrato], valores, '2026-06-01')[0]?.mensalidade).toBe(200);
  });

  it('D-623 · reajuste com data futura só vale a partir da data; contrato que não começou mostra o valor do início', () => {
    const valores = [
      { contrato_id: 'contrato-1', contrato_versao: 1, mensalidade: 100, vigente_desde: '2026-01-01' },
      { contrato_id: 'contrato-1', contrato_versao: 2, mensalidade: 110, vigente_desde: '2026-07-01' },
    ];
    expect(contratosComValor([contrato], valores, '2026-06-30')[0]?.mensalidade).toBe(100);
    expect(contratosComValor([contrato], valores, '2026-07-01')[0]?.mensalidade).toBe(110);
    expect(contratosComValor([contrato], valores, '2025-11-01')[0]?.mensalidade).toBe(100);
  });

  it('quem não recebe o valor do banco lê o contrato sem mensalidade', () => {
    expect(contratosComValor([contrato], [], '2026-06-01')[0]?.mensalidade).toBeNull();
  });
});

describe('D-151 · linhas da gestão', () => {
  it('a linha do banco vira registro do domínio', () => {
    const lidas = lerLinhas({ data: [LINHA_DO_ALERTA], error: null, status: 200 }, esquemaDaLinhaDoAlerta);
    expect(lidas.ok && lidas.valor[0]?.fazendaId).toBe('fazenda-1');
  });

  it('D-624 · D-1035 · os alertas de renovação e de frequência chegam à T-106 com a origem e o limite', () => {
    const linhas = [
      {
        ...LINHA_DO_ALERTA,
        tipo: 'renovacao_proxima',
        titulo: 'Renovação de contrato próxima',
        detalhe: 'Fim do contrato em 31/01/2027; o aviso começa 90 dias antes do fim',
      },
      {
        ...LINHA_DO_ALERTA,
        id: 'alerta-2',
        tipo: 'visita_fora_da_frequencia',
        titulo: 'Visita fora da frequência contratada',
        detalhe: 'Última visita concluída em 01/11/2026; a frequência mensal pede uma visita a cada 30 dias',
      },
    ];
    const lidas = lerLinhas({ data: linhas, error: null, status: 200 }, esquemaDaLinhaDoAlerta);
    expect(lidas.ok && lidas.valor.map(({ tipo, detalhe }) => [tipo, detalhe])).toEqual([
      ['renovacao_proxima', 'Fim do contrato em 31/01/2027; o aviso começa 90 dias antes do fim'],
      [
        'visita_fora_da_frequencia',
        'Última visita concluída em 01/11/2026; a frequência mensal pede uma visita a cada 30 dias',
      ],
    ]);
  });

  it('alerta de tipo que esta versão não conhece sai da lista sem esconder os outros', () => {
    const linhas = [{ ...LINHA_DO_ALERTA, id: 'alerta-novo', tipo: 'tipo_de_uma_versao_futura' }, LINHA_DO_ALERTA];
    const lidas = lerLinhasDosAlertas({ data: linhas, error: null, status: 200 });
    expect(lidas.ok && lidas.valor.map(({ id }) => id)).toEqual(['alerta-1']);
  });

  it('linha fora do contrato falha em vez de aparecer pela metade', () => {
    const resposta = { data: [{ ...LINHA_DO_ALERTA, gravidade: 'inventada' }], error: null, status: 200 };
    expect(lerLinhas(resposta, esquemaDaLinhaDoAlerta)).toEqual({ ok: false, erro: { codigo: 'falha_no_servidor' } });
  });
});

describe('ENG-156 · recusa das funções da gestão', () => {
  it.each([
    ['acao_fora_do_perfil', { codigo: 'sem_permissao' }],
    ['registro_desatualizado', { codigo: 'registro_desatualizado' }],
    ['motivo_obrigatorio', { codigo: 'recusado', motivo: 'motivo_obrigatorio' }],
    [undefined, { codigo: 'falha_no_servidor' }],
  ])('o código %s vira a falha que a tela explica', (codigo, esperada) => {
    expect(falhaDoCodigoDaGestao(codigo)).toEqual(esperada);
  });
});

describe('B2 · resposta da gestão da equipe Máxima', () => {
  it('o envelope de sucesso devolve a carteira liberada', () => {
    const lida = carteiraLiberadaDaEquipeMaxima({
      ok: true,
      ['dados']: { clientes: 3, paraGestor: 2, paraDiretoria: 1 },
    });
    expect(lida).toEqual({ ok: true, valor: { clientes: 3, paraGestor: 2, paraDiretoria: 1 } });
  });

  it('resposta fora do contrato vira falha no servidor, sem número inventado', () => {
    expect(carteiraLiberadaDaEquipeMaxima({ ok: true, ['dados']: { clientes: -1 } })).toEqual({
      ok: false,
      erro: { codigo: 'falha_no_servidor' },
    });
  });

  it.each(['fora_do_alcance_na_equipe_maxima', 'ultima_diretoria_ativa', 'pessoa_desativada'])(
    'o código %s chega à tela como recusa explicada',
    (codigo) => {
      expect(falhaDoCodigoDaGestao(codigo)).toEqual({ codigo: 'recusado', motivo: codigo });
    },
  );
});
