import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import { decidirDespesa, decidirSobreDespesaEnviada, type DadosDaDespesa, type DespesaDoConsultor } from './despesa.ts';
import { decidirClienteNovo, decidirImplantacao, documentoValido, type ComandoDoClienteNovo } from './implantacao.ts';
import { partesEmIgualdade, totaisDasDespesas } from './totaisDaDespesa.ts';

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
  fotoRef: 'despesa/d1/recibo.jpg',
  visitaId: null,
};

function despesa(mudancas: Partial<DespesaDoConsultor> = {}): DespesaDoConsultor {
  return {
    id: PEDAGIO.id,
    consultorId: 'bruno',
    versao: 1,
    dia: PEDAGIO.dia,
    categoria: PEDAGIO.categoria,
    km: PEDAGIO.km,
    valor: PEDAGIO.valor,
    detalhe: 'Praça BR-158',
    fotoRef: PEDAGIO.fotoRef,
    visitaId: null,
    situacao: 'lancada',
    motivo: null,
    repassar: true,
    semComprovante: false,
    motivoSemComprovante: null,
    valorPorKm: null,
    motivoDoAjuste: null,
    enviadaEm: null,
    decididaEm: null,
    decididaPor: null,
    partes: [],
    ...mudancas,
  };
}

const LANCADA: DespesaDoConsultor = despesa();

describe('T-108 · despesa do consultor: cada um lança e corrige só as suas', () => {
  it('o consultor lança a despesa com o texto aparado', () => {
    const lancada = decidirDespesa(null, { tipo: 'lancar', despesa: PEDAGIO }, por(CONSULTOR));
    expect(lancada).toEqual({ ok: true, valor: LANCADA });
  });

  it.each([
    ['quem não é da Máxima', DONO, PEDAGIO, 'acao_fora_do_perfil'],
    ['despesa no futuro', CONSULTOR, { ...PEDAGIO, dia: '2026-12-04' }, 'despesa_no_futuro'],
    ['km sem quilômetros', CONSULTOR, { ...PEDAGIO, categoria: 'km' as const, valorPorKm: 1.35 }, 'km_obrigatorio'],
    ['pedágio sem valor', CONSULTOR, { ...PEDAGIO, valor: 0 }, 'valor_obrigatorio'],
    ['despesa sem recibo e sem motivo', CONSULTOR, { ...PEDAGIO, fotoRef: null }, 'comprovante_obrigatorio'],
    [
      'sem comprovante sem motivo',
      CONSULTOR,
      { ...PEDAGIO, fotoRef: null, semComprovante: true, motivoSemComprovante: ' ' },
      'motivo_sem_comprovante_obrigatorio',
    ],
  ])('recusa %s', (...[, autor, entrada, esperado]) => {
    expect(codigo(decidirDespesa(null, { tipo: 'lancar', despesa: entrada }, por(autor)))).toBe(esperado);
  });

  it('sem comprovante grava com o motivo (D-976)', () => {
    const sem = { ...PEDAGIO, fotoRef: null, semComprovante: true, motivoSemComprovante: ' Praça sem nota ' };
    const lancada = decidirDespesa(null, { tipo: 'lancar', despesa: sem }, por(CONSULTOR));
    expect(lancada.ok && lancada.valor).toMatchObject({
      semComprovante: true,
      motivoSemComprovante: 'Praça sem nota',
      fotoRef: null,
    });
  });

  it('km vale km × valor por km vigente e o ajuste exige motivo (D-978)', () => {
    const km = { ...PEDAGIO, categoria: 'km' as const, km: 132, valor: null, valorPorKm: 1.35, valorPadraoPorKm: 1.35 };
    const lancada = decidirDespesa(null, { tipo: 'lancar', despesa: km }, por(CONSULTOR));
    expect(lancada.ok && lancada.valor).toMatchObject({ categoria: 'km', km: 132, valor: 178.2, valorPorKm: 1.35 });
    const ajuste = { ...km, valorPorKm: 1.5, valorPadraoPorKm: 1.35 };
    expect(codigo(decidirDespesa(null, { tipo: 'lancar', despesa: ajuste }, por(CONSULTOR)))).toBe(
      'motivo_do_ajuste_obrigatorio',
    );
    const comMotivo = decidirDespesa(
      null,
      { tipo: 'lancar', despesa: { ...ajuste, motivoDoAjuste: 'Estrada de chão' } },
      por(CONSULTOR),
    );
    expect(comMotivo.ok && comMotivo.valor).toMatchObject({
      valor: 198,
      valorPorKm: 1.5,
      motivoDoAjuste: 'Estrada de chão',
    });
  });

  it('o rateio em partes iguais fecha com o valor e o ajuste manual também (D-979)', () => {
    const partes = partesEmIgualdade(18.4, ['c1', 'c2', 'c3']);
    expect(partes.map(({ valor }) => valor)).toEqual([6.13, 6.13, 6.14]);
    const rateada = decidirDespesa(null, { tipo: 'lancar', despesa: { ...PEDAGIO, partes } }, por(CONSULTOR));
    expect(rateada.ok && rateada.valor.partes).toHaveLength(3);
    const torta = partes.map((parte, indice) => (indice === 0 ? { ...parte, valor: 1 } : parte));
    expect(
      codigo(decidirDespesa(null, { tipo: 'lancar', despesa: { ...PEDAGIO, partes: torta } }, por(CONSULTOR))),
    ).toBe('rateio_nao_fecha');
    const repetida = partes.map((parte) => ({ ...parte, clienteId: 'c1' }));
    expect(
      codigo(decidirDespesa(null, { tipo: 'lancar', despesa: { ...PEDAGIO, partes: repetida } }, por(CONSULTOR))),
    ).toBe('rateio_com_cliente_repetido');
  });

  it('km guarda os quilômetros e sobe a versão ao corrigir', () => {
    const km = {
      ...PEDAGIO,
      categoria: 'km' as const,
      km: 132,
      valor: null,
      valorPorKm: 1.2,
      valorPadraoPorKm: 1.2,
    };
    const corrigida = decidirDespesa(LANCADA, { tipo: 'corrigir', despesa: km }, por(CONSULTOR));
    expect(corrigida.ok && corrigida.valor).toMatchObject({ versao: 2, categoria: 'km', km: 132, valor: 158.4 });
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

  it('corrigir a recusada a devolve para o gestor como enviada, no mesmo mês', () => {
    const recusada = despesa({ situacao: 'recusada', motivo: 'Falta a nota', versao: 3 });
    const relancada = decidirDespesa(recusada, { tipo: 'corrigir', despesa: PEDAGIO }, por(CONSULTOR));
    expect(relancada.ok && relancada.valor).toMatchObject({
      situacao: 'enviada',
      motivo: null,
      versao: 4,
      enviadaEm: AGORA,
      decididaEm: null,
    });
    const outroMes = { ...PEDAGIO, dia: '2026-10-28' };
    expect(codigo(decidirDespesa(recusada, { tipo: 'corrigir', despesa: outroMes }, por(CONSULTOR)))).toBe(
      'mes_enviado',
    );
    expect(codigo(decidirDespesa(recusada, { tipo: 'anular', motivo: 'x' }, por(CONSULTOR)))).toBe(
      'situacao_nao_permite',
    );
    expect(codigo(decidirDespesa(recusada, { tipo: 'corrigir', despesa: PEDAGIO }, por(OUTRO_CONSULTOR)))).toBe(
      'despesa_de_outra_pessoa',
    );
  });

  it('o total ignora anuladas e recusadas e separa repassado de absorvido (D-981)', () => {
    const km = despesa({ id: 'd2', categoria: 'km', km: 100, valor: 120, fotoRef: null, valorPorKm: 1.2 });
    const anulada = despesa({ id: 'd3', situacao: 'anulada', valor: 500 });
    const recusada = despesa({ id: 'd4', situacao: 'recusada', valor: 900 });
    const absorvida = despesa({ id: 'd5', valor: 50, repassar: false });
    expect(totaisDasDespesas([LANCADA, km, anulada, recusada, absorvida])).toEqual({
      km: 100,
      valor: 188.4,
      semComprovante: 0,
      repassado: 138.4,
      absorvido: 50,
      aprovado: 0,
    });
  });
});

const GESTOR: UsuarioParaAutorizar = {
  id: 'gestor',
  equipeMaxima: ['gestor'],
  vinculos: [],
};

describe('T-303 · aprovação item a item (D-636)', () => {
  const ENVIADA = despesa({ situacao: 'enviada' });
  it('só o gestor decide e a recusa exige motivo', () => {
    expect(codigo(decidirSobreDespesaEnviada(ENVIADA, { tipo: 'aprovar' }, por(CONSULTOR)))).toBe(
      'acao_fora_do_perfil',
    );
    expect(codigo(decidirSobreDespesaEnviada(ENVIADA, { tipo: 'recusar', motivo: ' ' }, por(GESTOR)))).toBe(
      'motivo_obrigatorio',
    );
    const aprovada = decidirSobreDespesaEnviada(ENVIADA, { tipo: 'aprovar' }, por(GESTOR));
    expect(aprovada.ok && aprovada.valor).toMatchObject({ situacao: 'aprovada', decididaPor: 'gestor', versao: 2 });
    const recusada = decidirSobreDespesaEnviada(ENVIADA, { tipo: 'recusar', motivo: 'Falta a nota' }, por(GESTOR));
    expect(recusada.ok && recusada.valor).toMatchObject({ situacao: 'recusada', motivo: 'Falta a nota' });
    expect(codigo(decidirSobreDespesaEnviada(LANCADA, { tipo: 'aprovar' }, por(GESTOR)))).toBe('situacao_nao_permite');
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
