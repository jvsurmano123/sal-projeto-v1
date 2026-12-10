import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import { decidirDespesa, totaisDasDespesas, type DadosDaDespesa, type DespesaDoConsultor } from './despesa.ts';
import { decidirClienteNovo, decidirImplantacao, documentoValido, type ComandoDoClienteNovo } from './implantacao.ts';

const AGORA = '2026-12-03T12:00:00.000Z';
const FAZENDA = 'fazenda-1';
const CONSULTOR: UsuarioParaAutorizar = {
  id: 'bruno',
  equipeMaxima: ['consultor'],
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
};
const OUTRO_CONSULTOR: UsuarioParaAutorizar = { ...CONSULTOR, id: 'carla' };
const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  equipeMaxima: [],
  vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA }],
};
const por = (autor: UsuarioParaAutorizar) => ({ autor, agora: AGORA });
const codigo = (resultado: Resultado<unknown, { readonly codigo: string }>) =>
  resultado.ok ? 'ok' : resultado.erro.codigo;

const PEDAGIO: DadosDaDespesa = {
  id: 'd1',
  dia: '2026-12-02',
  categoria: 'pedagio',
  km: null,
  valor: 18.4,
  detalhe: ' Praça BR-158 ',
  fotoRef: null,
  visitaId: null,
};

const LANCADA: DespesaDoConsultor = {
  ...PEDAGIO,
  detalhe: 'Praça BR-158',
  consultorId: 'bruno',
  versao: 1,
  situacao: 'lancada',
  motivo: null,
};

describe('T-108 · despesa do consultor: cada um lança e corrige só as suas', () => {
  it('o consultor lança a despesa com o texto aparado', () => {
    const lancada = decidirDespesa(null, { tipo: 'lancar', despesa: PEDAGIO }, por(CONSULTOR));
    expect(lancada).toEqual({ ok: true, valor: LANCADA });
  });

  it.each([
    ['quem não é da Máxima', DONO, PEDAGIO, 'acao_fora_do_perfil'],
    ['despesa no futuro', CONSULTOR, { ...PEDAGIO, dia: '2026-12-04' }, 'despesa_no_futuro'],
    ['km sem quilômetros', CONSULTOR, { ...PEDAGIO, categoria: 'km' as const }, 'km_obrigatorio'],
    ['pedágio sem valor', CONSULTOR, { ...PEDAGIO, valor: 0 }, 'valor_obrigatorio'],
  ])('recusa %s', (...[, autor, despesa, esperado]) => {
    expect(codigo(decidirDespesa(null, { tipo: 'lancar', despesa }, por(autor)))).toBe(esperado);
  });

  it('km guarda os quilômetros e sobe a versão ao corrigir', () => {
    const km = { ...PEDAGIO, categoria: 'km' as const, km: 132, valor: null };
    const corrigida = decidirDespesa(LANCADA, { tipo: 'corrigir', despesa: km }, por(CONSULTOR));
    expect(corrigida.ok && corrigida.valor).toMatchObject({ versao: 2, categoria: 'km', km: 132, valor: null });
  });

  it('outra pessoa não corrige nem anula; anular pede motivo', () => {
    expect(codigo(decidirDespesa(LANCADA, { tipo: 'anular', motivo: 'x' }, por(OUTRO_CONSULTOR)))).toBe(
      'despesa_de_outra_pessoa',
    );
    expect(codigo(decidirDespesa(LANCADA, { tipo: 'anular', motivo: ' ' }, por(CONSULTOR)))).toBe('motivo_obrigatorio');
    const anulada = decidirDespesa(LANCADA, { tipo: 'anular', motivo: 'Lancei duas vezes' }, por(CONSULTOR));
    expect(anulada.ok && anulada.valor.situacao).toBe('anulada');
    expect(anulada.ok && codigo(decidirDespesa(anulada.valor, { tipo: 'anular', motivo: 'y' }, por(CONSULTOR)))).toBe(
      'situacao_nao_permite',
    );
  });

  it('o total ignora as anuladas e conta o que falta de comprovante (km não precisa de foto)', () => {
    const km: DespesaDoConsultor = { ...LANCADA, id: 'd2', categoria: 'km', km: 100, valor: null };
    const anulada: DespesaDoConsultor = { ...LANCADA, id: 'd3', situacao: 'anulada', valor: 500 };
    expect(totaisDasDespesas([LANCADA, km, anulada])).toEqual({ km: 100, valor: 18.4, semComprovante: 1 });
  });
});

const CLIENTE: ComandoDoClienteNovo = {
  tipo: 'cadastrar',
  cliente: {
    id: 'c1',
    nome: ' Agro Exemplo ',
    tipoPessoa: 'juridica',
    documento: '12.345.678/0001-90',
    fazendas: [{ fazendaId: 'f1', nome: ' Aurora ', fuso: 'America/Rio_Branco' }],
    socios: [' Ana Sócia '],
  },
};

describe('T-120 · novo cliente: a equipe da Máxima cadastra com documento válido', () => {
  it('o consultor cadastra e fica como responsável', () => {
    const cadastrado = decidirClienteNovo(null, CLIENTE, por(CONSULTOR));
    expect(cadastrado.ok && cadastrado.valor).toEqual({
      id: 'c1',
      versao: 1,
      nome: 'Agro Exemplo',
      tipoPessoa: 'juridica',
      documento: '12345678000190',
      fazendas: [{ fazendaId: 'f1', nome: 'Aurora', fuso: 'America/Rio_Branco' }],
      socios: ['Ana Sócia'],
      consultorId: 'bruno',
    });
  });

  it.each([
    ['dono do cliente', DONO, CLIENTE.cliente, 'acao_fora_do_perfil'],
    ['CPF com 14 dígitos', CONSULTOR, { ...CLIENTE.cliente, tipoPessoa: 'fisica' as const }, 'documento_invalido'],
    ['sem fazenda', CONSULTOR, { ...CLIENTE.cliente, fazendas: [] }, 'cliente_sem_fazenda'],
    [
      'fazenda repetida',
      CONSULTOR,
      {
        ...CLIENTE.cliente,
        fazendas: [
          { fazendaId: 'f1', nome: 'Aurora', fuso: 'America/Cuiaba' as const },
          { fazendaId: 'f2', nome: 'aurora ', fuso: 'America/Cuiaba' as const },
        ],
      },
      'fazenda_repetida',
    ],
    [
      'fuso fora do Brasil',
      CONSULTOR,
      {
        ...CLIENTE.cliente,
        fazendas: [
          Object.assign(
            { fazendaId: 'f1', nome: 'Aurora', fuso: 'America/Cuiaba' as const },
            { fuso: 'Europe/Lisbon' },
          ),
        ],
      },
      'fuso_invalido',
    ],
    ['sócio sem nome', CONSULTOR, { ...CLIENTE.cliente, socios: [' '] }, 'socio_sem_nome'],
    [
      'sócio de pessoa física',
      CONSULTOR,
      { ...CLIENTE.cliente, tipoPessoa: 'fisica' as const, documento: '123.456.789-01' },
      'pessoa_fisica_sem_socios',
    ],
  ])('recusa %s', (...[, autor, cliente, esperado]) => {
    expect(codigo(decidirClienteNovo(null, { tipo: 'cadastrar', cliente }, por(autor)))).toBe(esperado);
  });

  it('confere o tamanho do CPF e do CNPJ', () => {
    expect(documentoValido('fisica', '123.456.789-01')).toBe(true);
    expect(documentoValido('juridica', '123.456.789-01')).toBe(false);
  });
});

describe('T-121 · implantação: só o consultor da fazenda cria retiro e lote', () => {
  const retiro = { tipo: 'criar_retiro' as const, retiro: { id: 'r1', fazendaId: FAZENDA, nome: ' Sede ' } };
  const lote = {
    tipo: 'criar_lote' as const,
    lote: { id: 'l1', fazendaId: FAZENDA, nome: 'Garrotes 1', pastoId: 'p1', categoriaId: 'k1', cabecas: 120 },
  };

  it('cria o retiro com o nome aparado e o lote com as cabeças', () => {
    expect(decidirImplantacao(null, retiro, por(CONSULTOR))).toEqual({
      ok: true,
      valor: { id: 'r1', fazendaId: FAZENDA, nome: 'Sede', versao: 1 },
    });
    expect(codigo(decidirImplantacao(null, lote, por(CONSULTOR)))).toBe('ok');
  });

  it.each([
    ['o dono', DONO, lote, 'acao_fora_do_perfil'],
    ['lote sem cabeças', CONSULTOR, { ...lote, lote: { ...lote.lote, cabecas: 0 } }, 'cabecas_invalidas'],
    ['retiro sem nome', CONSULTOR, { ...retiro, retiro: { ...retiro.retiro, nome: ' ' } }, 'nome_obrigatorio'],
  ])('recusa %s', (...[, autor, comando, esperado]) => {
    expect(codigo(decidirImplantacao(null, comando, por(autor)))).toBe(esperado);
  });

  it('D-312 · grava a composição com era e raça; sem composição, a era fica estimada pela categoria', () => {
    const composicao = [
      { categoriaId: 'k1', cabecas: 80, era: '2025-03-01', eraEstimada: false, racaId: 'nelore' },
      { categoriaId: 'k2', cabecas: 40, era: null, eraEstimada: false, racaId: null },
    ];
    const completo = decidirImplantacao(null, { ...lote, lote: { ...lote.lote, composicao } }, por(CONSULTOR));
    expect(completo.ok && 'composicao' in completo.valor && completo.valor.composicao).toEqual([
      composicao[0],
      { ...composicao[1], eraEstimada: true },
    ]);
    const simples = decidirImplantacao(null, lote, por(CONSULTOR));
    expect(simples.ok && 'composicao' in simples.valor && simples.valor.composicao).toEqual([
      { categoriaId: 'k1', cabecas: 120, era: null, eraEstimada: true, racaId: null },
    ]);
  });

  it.each([
    ['composição que não soma o lote', [{ categoriaId: 'k1', cabecas: 10, era: null }], 'composicao_incoerente'],
    ['primeira categoria diferente', [{ categoriaId: 'k9', cabecas: 120, era: null }], 'composicao_incoerente'],
    ['era no futuro', [{ categoriaId: 'k1', cabecas: 120, era: '2027-01-01' }], 'era_invalida'],
    ['era fora do primeiro dia do mês', [{ categoriaId: 'k1', cabecas: 120, era: '2025-03-15' }], 'era_invalida'],
    ['linha sem cabeças', [{ categoriaId: 'k1', cabecas: 0, era: null }], 'cabecas_invalidas'],
    [
      'duas linhas iguais (mesma categoria, era e raça)',
      [
        { categoriaId: 'k1', cabecas: 60, era: null },
        { categoriaId: 'k1', cabecas: 60, era: null },
      ],
      'composicao_repetida',
    ],
  ])('recusa %s', (...[, linhas, esperado]) => {
    const composicao = linhas.map((linha) => ({ ...linha, eraEstimada: true, racaId: null }));
    expect(codigo(decidirImplantacao(null, { ...lote, lote: { ...lote.lote, composicao } }, por(CONSULTOR)))).toBe(
      esperado,
    );
  });

  it('não recria o que já existe', () => {
    const existente = { id: 'r1', fazendaId: FAZENDA, nome: 'Sede', versao: 1 };
    expect(codigo(decidirImplantacao(existente, retiro, por(CONSULTOR)))).toBe('situacao_nao_permite');
  });
});
