import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  MOTIVOS_DA_RECUSA,
  motivoDaRecusa,
  motivoDeNaoSalvar,
  motivoDoQueDaParaCorrigir,
  type CodigoDaRecusa,
} from './motivosDaRecusa.ts';

const RAIZ = `${import.meta.dirname}/../../../../../..`;
const GENERICO = 'O servidor não aceitou este lançamento. Avise o gerente.';

function codigosNoFonte(caminho: string, padrao: RegExp): ReadonlyArray<string> {
  const fonte = readFileSync(`${RAIZ}/${caminho}`, 'utf8');
  return [...new Set([...fonte.matchAll(padrao)].flatMap(([, codigo = '']) => (codigo === '' ? [] : [codigo])))];
}

function trecho(caminho: string, inicio: string): ReadonlyArray<string> {
  const fonte = readFileSync(`${RAIZ}/${caminho}`, 'utf8');
  const [, depois = ''] = fonte.split(inicio);
  const [lista = ''] = depois.split(';');
  return [...lista.matchAll(/'([a-z_]+)'/g)].map(([, codigo = '']) => codigo).filter((codigo) => codigo !== 'codigo');
}

const DO_SERVIDOR = [
  ...codigosNoFonte('supabase/functions/registrar-eventos/registrarEventos.ts', /codigo: '([a-z_]+)'/g),
  ...trecho(
    'supabase/functions/_compartilhado/adaptadores/repositorioDosLancamentosSupabase.ts',
    'const codigosDaRecusa =',
  ),
  ...trecho('packages/aplicacao/src/campo/servidor/portas.ts', 'export type FalhaDaGravacaoDoLancamento ='),
  ...trecho('packages/aplicacao/src/campo/servidor/avaliacaoDoLancamento.ts', 'const ERROS_DE_PERMISSAO:'),
  ...trecho('packages/dominio/src/campo/lancamento.ts', 'export type CodigoDoErroDoCampo ='),
  ...codigosNoFonte(
    'supabase/migrations/20261215165338_central_recusa_volta_com_motivo_e_reenvio_ligado_c4.sql',
    /'recusado', 'erro', '([a-z_]+)'/g,
  ),
];

describe('SAA-263 · toda recusa tem motivo em palavras', () => {
  it('acha os códigos em cada lugar do servidor', () => {
    expect(DO_SERVIDOR).toEqual(
      expect.arrayContaining([
        'payload_versao_desconhecida',
        'reenvio_invalido',
        'chave_reutilizada',
        'nao_e_o_responsavel',
        'vedacao_sobreposta',
        'lancamento_apos_desativacao',
      ]),
    );
  });

  it.each([...new Set([...DO_SERVIDOR, ...Object.keys(MOTIVOS_DA_RECUSA)])])('%s está traduzido', (codigo) => {
    const texto = motivoDaRecusa({ codigo });
    expect(texto).not.toBe(GENERICO);
    expect(texto).not.toMatch(/_|undefined/);
    expect(texto).toMatch(/^[A-ZÀ-Ú].+\.$/);
  });

  it.each<[CodigoDaRecusa, RegExp]>([
    ['acao_desligada_para_o_usuario', /desligado para você.*gerente/],
    ['nao_e_o_responsavel', /outra pessoa.*gerente/],
    ['lote_a_caminho', /a caminho de outro retiro.*Tentar de novo/],
    ['ajuste_local_sem_justificativa', /motivo da mudança/],
    ['evento_de_outra_pessoa', /Outra pessoa.*gerente/],
    ['payload_versao_desconhecida', /versão do aplicativo.*Não descarte/],
  ])('%s diz o que fazer', (codigo, texto) => {
    expect(motivoDaRecusa({ codigo })).toMatch(texto);
  });

  it.each(['codigo_que_ainda_nao_existe', 'constructor', ''])('nunca mostra o código cru: "%s"', (codigo) => {
    expect(motivoDaRecusa({ codigo })).toBe(GENERICO);
    expect(motivoDoQueDaParaCorrigir({ codigo })).toBe(GENERICO);
    expect(motivoDeNaoSalvar(codigo)).toBe('Não deu para salvar. Confira os dados e tente de novo.');
  });
});

describe('SAA-263 · a recusa aponta o campo', () => {
  const codigo = 'lancamento_invalido';

  it.each([
    ['payload.observacao', 'Observação'],
    ['payload.detalhes.observacao', 'Observação'],
    ['payload.linhas.0.cabecas', 'Cabeças'],
    ['payload.gta', 'GTA'],
  ])('%s vira o nome que a pessoa vê', (campo, nome) => {
    expect(motivoDoQueDaParaCorrigir({ codigo, campo })).toBe(
      `O servidor não aceitou o campo “${nome}”. Corrija esse campo, ou descarte e lance de novo.`,
    );
    expect(motivoDaRecusa({ codigo, campo })).toBe(
      `O servidor não aceitou o campo “${nome}”. Descarte e lance de novo.`,
    );
  });

  it.each([null, 'payloadVersao', 'versoesConhecidas.x'])('campo que a pessoa não conhece não aparece: %s', (campo) => {
    expect(motivoDoQueDaParaCorrigir({ codigo, campo })).toBe('O lançamento veio incompleto. Corrija ou descarte.');
  });
});
