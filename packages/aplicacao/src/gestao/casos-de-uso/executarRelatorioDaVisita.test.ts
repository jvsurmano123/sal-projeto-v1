import { falha, paraInstante, sucesso, type RelatorioDaVisita, type Visita } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import type { GravacaoDaGestao } from '../portas.ts';
import type { RepositorioDoRelatorioDaVisita } from '../portasDoRelatorioDaVisita.ts';
import { criarExecutarRelatorioDaVisita } from './executarRelatorioDaVisita.ts';

const VISITA: Visita = {
  id: 'v1',
  fazendaId: 'f1',
  versao: 3,
  consultorId: 'c1',
  dia: '2026-12-21',
  hora: '08:00',
  objetivo: 'Mensal',
  situacao: 'concluida',
  roteiro: [],
  kmInicial: 1,
  kmFinal: 2,
  checkinEm: null,
  checkoutEm: '2026-12-21T15:00:00Z',
  relatorio: '',
  motivo: null,
};
const AUTOR = { id: 'c1', equipeMaxima: [], vinculos: [{ papel: 'consultor_secundario' as const, fazendaId: 'f1' }] };

function montar(troca: Partial<RepositorioDoRelatorioDaVisita> = {}) {
  const gravacoes: Array<GravacaoDaGestao<RelatorioDaVisita>> = [];
  const executar = criarExecutarRelatorioDaVisita({
    relogio: { agora: () => paraInstante(Date.parse('2026-12-21T16:00:00Z')) },
    repositorio: {
      lerBase: () => Promise.resolve(sucesso({ visita: VISITA, fotos: [] })),
      ler: () => Promise.resolve(sucesso(null)),
      jaGravou: () => Promise.resolve(sucesso('nova')),
      guardar: (gravacao) => {
        gravacoes.push(gravacao);
        return Promise.resolve(sucesso(null));
      },
      ...troca,
    },
  });
  const salvar = () =>
    executar({ chave: 'k1', id: 'v1', autor: AUTOR, comando: { tipo: 'salvar_resumo', resumo: 'Texto', lido: null } });
  return { salvar, gravacoes };
}

describe('SAA-267 · salvar o relatório da visita no servidor', () => {
  it('a primeira gravação cria a versão 1 esperando que não exista nenhuma', async () => {
    const { salvar, gravacoes } = montar();
    expect(await salvar()).toEqual(sucesso({ id: 'v1', versao: 1 }));
    expect(gravacoes).toMatchObject([{ versaoEsperada: 0, registro: { resumo: 'Texto', atualizadoPor: 'c1' } }]);
  });

  it('visita que não existe ou falha de leitura não grava', async () => {
    const semVisita = montar({ lerBase: () => Promise.resolve(sucesso({ visita: null, fotos: [] })) });
    expect(await semVisita.salvar()).toEqual(falha({ codigo: 'registro_nao_encontrado' }));
    const semConexao = montar({ lerBase: () => Promise.resolve(falha({ codigo: 'sem_conexao' })) });
    expect(await semConexao.salvar()).toEqual(falha({ codigo: 'sem_conexao' }));
    expect([...semVisita.gravacoes, ...semConexao.gravacoes]).toEqual([]);
  });

  it('gravação concorrente volta como desatualizada', async () => {
    const { salvar } = montar({ guardar: () => Promise.resolve(falha({ codigo: 'registro_desatualizado' })) });
    expect(await salvar()).toEqual(falha({ codigo: 'registro_desatualizado' }));
  });
});
