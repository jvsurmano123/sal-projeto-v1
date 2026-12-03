import { decidirAlerta, falha, paraInstante, sucesso, type AlertaDaFazenda } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import type { GravacaoDaGestao, RepositorioDaGestao } from '../portas.ts';
import { criarExecutarComando } from './executarComando.ts';

const ALERTA: AlertaDaFazenda = {
  id: 'al1',
  fazendaId: 'f1',
  versao: 3,
  tipo: 'acao_vencida',
  gravidade: 'critico',
  titulo: 'Ação vencida',
  detalhe: '',
  abertoEm: '2026-12-01T00:00:00.000Z',
  situacao: 'aberto',
  justificativa: null,
  tratadoPor: null,
  tratadoEm: null,
};

const CONSULTOR = {
  id: 'c1',
  equipeMaxima: [],
  vinculos: [{ papel: 'consultor_responsavel' as const, fazendaId: 'f1' }],
};

function montar(parcial: Partial<RepositorioDaGestao<AlertaDaFazenda>> = {}) {
  const gravacoes: Array<GravacaoDaGestao<AlertaDaFazenda>> = [];
  const executar = criarExecutarComando({
    decidir: decidirAlerta,
    relogio: { agora: () => paraInstante(Date.parse('2026-12-03T12:00:00.000Z')) },
    repositorio: {
      ler: () => Promise.resolve(sucesso(ALERTA)),
      jaGravou: () => Promise.resolve(sucesso('nova')),
      guardar: (gravacao) => {
        gravacoes.push(gravacao);
        return Promise.resolve(sucesso(null));
      },
      ...parcial,
    },
  });
  const tratar = (justificativa = 'raio', id = 'al1') =>
    executar({ chave: 'k1', id, autor: CONSULTOR, comando: { tipo: 'tratar', justificativa } });
  return { tratar, gravacoes };
}

describe('comando da gestão: lê, decide e grava com a versão esperada', () => {
  it('grava o registro decidido com autor, instante e versão anterior', async () => {
    const { tratar, gravacoes } = montar();
    expect(await tratar()).toEqual(sucesso({ id: 'al1', versao: 4 }));
    expect(gravacoes).toMatchObject([
      { chave: 'k1', autorId: 'c1', versaoEsperada: 3, registro: { tratadoEm: '2026-12-03T12:00:00.000Z' } },
    ]);
  });

  it('a recusa do domínio não grava nada', async () => {
    const { tratar, gravacoes } = montar();
    expect(await tratar(' ')).toEqual(falha({ codigo: 'motivo_obrigatorio' }));
    expect(gravacoes).toEqual([]);
  });

  it('ENG-090 · repetir a chave não decide de novo e devolve o que já está gravado', async () => {
    const { tratar } = montar({ jaGravou: () => Promise.resolve(sucesso('ja_gravou')) });
    expect(await tratar(' ')).toEqual(sucesso({ id: 'al1', versao: 3 }));
  });

  it('ENG-090 · a chave com outro conteúdo é recusada pela gravação', async () => {
    const { tratar } = montar({
      jaGravou: () => Promise.resolve(sucesso('ja_gravou')),
      guardar: () => Promise.resolve(falha({ codigo: 'chave_reutilizada' })),
    });
    expect(await tratar()).toEqual(falha({ codigo: 'chave_reutilizada' }));
  });

  it('o id do pedido precisa ser o do registro', async () => {
    const { tratar, gravacoes } = montar();
    expect(await tratar('raio', 'outro')).toEqual(falha({ codigo: 'id_do_registro_nao_confere' }));
    expect(gravacoes).toEqual([]);
  });

  it.each(['ler', 'jaGravou'] as const)('falha de conexão ao %s volta como está', async (porta) => {
    const { tratar } = montar({ [porta]: () => Promise.resolve(falha({ codigo: 'sem_conexao' })) });
    expect(await tratar()).toEqual(falha({ codigo: 'sem_conexao' }));
  });

  it('registro que mudou depois da leitura volta como desatualizado', async () => {
    const { tratar } = montar({ guardar: () => Promise.resolve(falha({ codigo: 'registro_desatualizado' })) });
    expect(await tratar()).toEqual(falha({ codigo: 'registro_desatualizado' }));
  });
});
