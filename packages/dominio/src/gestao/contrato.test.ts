import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { PapelDaMaxima } from '../autorizacao/matrizDePermissoes.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import {
  contratoHistoricoDosValores,
  contratoMensalidadeNoDia,
  contratoReajusteAgendado,
  contratoRecusaDeQuemCuida,
  decidirContrato,
  type Contrato,
  type ContratoValorVersionado,
} from './contrato.ts';

const FAZENDA = 'fazenda-1';
const OUTRA_FAZENDA = 'fazenda-2';
const AGORA = '2026-12-10T12:00:00.000Z';

function daMaxima(papel: PapelDaMaxima, fazendaId: string = FAZENDA): UsuarioParaAutorizar {
  return { id: papel, equipeMaxima: [], vinculos: [{ papel, fazendaId }] };
}

const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  equipeMaxima: [],
  vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA }],
};

const por = (autor: UsuarioParaAutorizar) => ({ autor, agora: AGORA });
const codigo = (resultado: Resultado<unknown, { readonly codigo: string }>) =>
  resultado.ok ? 'ok' : resultado.erro.codigo;

const CONTRATO: Contrato = {
  id: 'c1',
  clienteId: 'cliente-1',
  versao: 3,
  inicio: '2026-01-15',
  fim: '2027-01-15',
  renovacao: 'manual',
  fazendas: [{ fazendaId: FAZENDA, frequencia: 'mensal' }],
  mensalidade: 1000,
  situacao: 'vigente',
};

const reajuste = (vigenteDesde: string, mensalidade = 1100) => ({
  tipo: 'reajustar' as const,
  mensalidade,
  vigenteDesde,
});

describe('D-623 · T-304 · reajuste do contrato', () => {
  it('gera uma versão nova do valor com a data de vigência, sem mexer na vigência do contrato', () => {
    expect(decidirContrato(CONTRATO, reajuste('2026-07-01'), por(daMaxima('diretoria')))).toEqual({
      ok: true,
      valor: { ...CONTRATO, versao: 4, mensalidade: 1100 },
    });
  });

  it.each([
    ['gestor da região (D-1038: o valor é só da diretoria)', daMaxima('gestor_regiao'), 'acao_fora_do_perfil'],
    ['diretoria', daMaxima('diretoria'), 'ok'],
    ['gestor de outra região', daMaxima('gestor_regiao', OUTRA_FAZENDA), 'sem_vinculo_com_a_fazenda'],
    ['consultor responsável', daMaxima('consultor_responsavel'), 'acao_fora_do_perfil'],
    ['diretoria técnica', daMaxima('diretoria_tecnica'), 'acao_fora_do_perfil'],
    ['dono do cliente', DONO, 'acao_fora_do_perfil'],
  ])('D-622 · reajuste por %s', (_nome, autor, esperado) => {
    expect(codigo(decidirContrato(CONTRATO, reajuste('2026-07-01'), por(autor)))).toBe(esperado);
  });

  it('o reajuste vale dentro da vigência: do início até a véspera do fim', () => {
    const gestor = por(daMaxima('diretoria'));
    expect(codigo(decidirContrato(CONTRATO, reajuste(CONTRATO.inicio), gestor))).toBe('ok');
    expect(codigo(decidirContrato(CONTRATO, reajuste('2027-01-14'), gestor))).toBe('ok');
    expect(codigo(decidirContrato(CONTRATO, reajuste('2026-01-14'), gestor))).toBe(
      'contrato_com_reajuste_fora_da_vigencia',
    );
    expect(codigo(decidirContrato(CONTRATO, reajuste(CONTRATO.fim), gestor))).toBe(
      'contrato_com_reajuste_fora_da_vigencia',
    );
  });

  it('contrato encerrado não recebe reajuste e contrato que não existe também não', () => {
    const gestor = por(daMaxima('diretoria'));
    expect(codigo(decidirContrato({ ...CONTRATO, situacao: 'encerrado' }, reajuste('2026-07-01'), gestor))).toBe(
      'situacao_nao_permite',
    );
    expect(codigo(decidirContrato(null, reajuste('2026-07-01'), gestor))).toBe('registro_nao_encontrado');
  });
});

describe('D-623 · a mensalidade só muda por reajuste', () => {
  it('editar o contrato com outro valor mantém a mensalidade: a mudança de valor passa pelo reajuste', () => {
    const editado = decidirContrato(
      CONTRATO,
      {
        tipo: 'editar',
        contrato: {
          id: CONTRATO.id,
          clienteId: CONTRATO.clienteId,
          inicio: CONTRATO.inicio,
          fim: CONTRATO.fim,
          renovacao: 'automatica',
          fazendas: CONTRATO.fazendas,
          mensalidade: 1500,
        },
      },
      por(daMaxima('gestor_regiao')),
    );
    expect(editado).toEqual({
      ok: true,
      valor: { ...CONTRATO, versao: 4, renovacao: 'automatica', mensalidade: 1000 },
    });
  });
});

describe('D-622 · quem cuida do contrato e do PDF assinado', () => {
  it('precisa ser gestor da região ou diretoria em todas as fazendas do contrato', () => {
    const fazendas = [
      { fazendaId: FAZENDA, frequencia: 'mensal' as const },
      { fazendaId: OUTRA_FAZENDA, frequencia: 'mensal' as const },
    ];
    expect(contratoRecusaDeQuemCuida(daMaxima('diretoria'), CONTRATO.fazendas)).toBeNull();
    expect(contratoRecusaDeQuemCuida(daMaxima('gestor_regiao'), fazendas)).toEqual({
      codigo: 'sem_vinculo_com_a_fazenda',
    });
    expect(contratoRecusaDeQuemCuida(daMaxima('consultor_responsavel'), CONTRATO.fazendas)).toEqual({
      codigo: 'acao_fora_do_perfil',
    });
  });
});

const HISTORICO: ReadonlyArray<ContratoValorVersionado> = [
  { versao: 3, mensalidade: 1100, vigenteDesde: '2026-07-01' },
  { versao: 1, mensalidade: 1000, vigenteDesde: '2026-01-15' },
  { versao: 2, mensalidade: 1000, vigenteDesde: '2026-01-15' },
  { versao: 4, mensalidade: 1100, vigenteDesde: '2026-07-01' },
];

describe('D-623 · histórico do valor do contrato', () => {
  it('o valor anterior fica no histórico; versões que não mudaram o valor nem a data não repetem', () => {
    expect(contratoHistoricoDosValores(HISTORICO)).toEqual([
      { versao: 1, mensalidade: 1000, vigenteDesde: '2026-01-15' },
      { versao: 3, mensalidade: 1100, vigenteDesde: '2026-07-01' },
    ]);
  });

  it('a mensalidade de um dia é a da versão mais nova que já vale naquele dia', () => {
    expect(contratoMensalidadeNoDia(HISTORICO, '2026-06-30')).toBe(1000);
    expect(contratoMensalidadeNoDia(HISTORICO, '2026-07-01')).toBe(1100);
    expect(contratoMensalidadeNoDia(HISTORICO, '2025-12-31')).toBeNull();
  });

  it('valor gravado antes da data de vigência existir vale desde o início', () => {
    expect(contratoMensalidadeNoDia([{ versao: 1, mensalidade: 1000, vigenteDesde: null }], '2020-01-01')).toBe(1000);
  });

  it('reajuste com data futura fica agendado e some quando a data chega', () => {
    expect(contratoReajusteAgendado(HISTORICO, '2026-06-30')).toEqual({
      versao: 4,
      mensalidade: 1100,
      vigenteDesde: '2026-07-01',
    });
    expect(contratoReajusteAgendado(HISTORICO, '2026-07-01')).toBeNull();
    expect(contratoReajusteAgendado([], '2026-07-01')).toBeNull();
  });
});
