import { falha, sucesso, type Resultado, type Visita } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import type { FalhaAoLerVisita, FalhaDoPedidoDeGestao } from '../portas.ts';
import { criarSalvarRelatorioDaVisita } from './salvarRelatorioDaVisita.ts';

const VISITA: Visita = {
  id: 'visita-1',
  fazendaId: 'fazenda-exemplo',
  versao: 4,
  consultorId: 'consultor-exemplo',
  dia: '2026-12-01',
  hora: '07:30',
  objetivo: 'Visita mensal',
  situacao: 'concluida',
  roteiro: [],
  kmInicial: 100,
  kmFinal: 160,
  checkinEm: null,
  checkoutEm: null,
  relatorio: 'Aguadas boas.',
  motivo: null,
};

function montar(
  relida: Resultado<Visita | null, FalhaAoLerVisita>,
  resposta: Resultado<null, FalhaDoPedidoDeGestao> = sucesso(null),
) {
  const enviados: unknown[] = [];
  const salvar = criarSalvarRelatorioDaVisita({
    novoId: () => 'chave-1',
    lerVisita: () => Promise.resolve(relida),
    enviarVisita: (pedido) => {
      enviados.push(pedido);
      return Promise.resolve(resposta);
    },
  });
  return {
    enviados,
    salvar: () => salvar({ visitaId: 'visita-1', lido: 'Aguadas boas.', editado: 'Aguadas ótimas.' }),
  };
}

describe('SAA-263 · T-105 · salvar o relatório relê a visita antes de gravar', () => {
  it('grava o texto editado junto da observação que chegou', async () => {
    const { salvar, enviados } = montar(sucesso({ ...VISITA, relatorio: 'Aguadas boas.\nCocho vazio' }));
    const relatorio = 'Aguadas ótimas.\nCocho vazio';
    expect(await salvar()).toEqual(sucesso(relatorio));
    expect(enviados).toEqual([{ chave: 'chave-1', id: 'visita-1', comando: { tipo: 'salvar_relatorio', relatorio } }]);
  });

  it('não envia outra vez o que o servidor já gravou', async () => {
    const { salvar, enviados } = montar(sucesso({ ...VISITA, relatorio: 'Aguadas ótimas.' }));
    expect(await salvar()).toEqual(sucesso('Aguadas ótimas.'));
    expect(enviados).toEqual([]);
  });

  it.each([
    ['o texto foi reescrito', sucesso({ ...VISITA, relatorio: 'Outro texto' }), 'relatorio_mudou'],
    ['a visita sumiu', sucesso(null), 'visita_nao_encontrada'],
    ['a leitura falhou', falha({ codigo: 'sem_conexao' } as const), 'sem_conexao'],
  ])('não grava quando %s', async (_caso, relida, codigo) => {
    const { salvar, enviados } = montar(relida);
    expect(await salvar()).toEqual(falha({ codigo }));
    expect(enviados).toEqual([]);
  });

  it('devolve a recusa do servidor', async () => {
    const recusa = falha({ codigo: 'registro_desatualizado' } as const);
    expect(await montar(sucesso(VISITA), recusa).salvar()).toEqual(recusa);
  });
});
