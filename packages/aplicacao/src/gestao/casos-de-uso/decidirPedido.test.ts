import { decidirPedido, falha, paraInstante, sucesso, type PedidoDeAprovacao } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import type { GravacaoDaGestao, RepositorioDaGestao } from '../portas.ts';
import { criarExecutarComando } from './executarComando.ts';

const FAZENDA = 'f1';
const PEDIDO: PedidoDeAprovacao = {
  id: 'p1',
  fazendaId: FAZENDA,
  versao: 1,
  tipo: 'transferencia',
  titulo: '10 cabeças',
  detalhe: '',
  solicitanteId: 'capataz',
  solicitadoEm: '2026-12-03T11:00:00.000Z',
  situacao: 'pendente',
  motivo: null,
  decididoPor: null,
  decididoEm: null,
};

function montar(pedido: PedidoDeAprovacao = PEDIDO) {
  const gravacoes: Array<GravacaoDaGestao<PedidoDeAprovacao>> = [];
  const executar = criarExecutarComando({
    decidir: decidirPedido,
    relogio: { agora: () => paraInstante(Date.parse('2026-12-03T12:00:00.000Z')) },
    repositorio: {
      ler: () => Promise.resolve(sucesso(pedido)),
      jaGravou: () => Promise.resolve(sucesso('nova')),
      guardar: (gravacao) => {
        gravacoes.push(gravacao);
        return Promise.resolve(sucesso(null));
      },
    } satisfies RepositorioDaGestao<PedidoDeAprovacao>,
  });
  const decidir = (autor: Parameters<typeof executar>[0]['autor']) =>
    executar({ chave: 'k1', id: PEDIDO.id, autor, comando: { tipo: 'aprovar' } });
  return { decidir, gravacoes };
}

describe('D-716 · decisão do pedido no caso de uso', () => {
  it('gerente com aprovar desligado não grava a decisão', async () => {
    const { decidir, gravacoes } = montar();
    const resultado = await decidir({
      id: 'gerente',
      equipeMaxima: [],
      vinculos: [
        {
          papel: 'usuario_fazenda',
          fazendaId: FAZENDA,
          perfil: 'gerente',
          retiros: [],
          excecoes: { aprovar: 'desliga' },
        },
      ],
    });
    expect(resultado).toEqual(falha({ codigo: 'acao_desligada_para_o_usuario' }));
    expect(gravacoes).toEqual([]);
  });

  it('exceção ligada na fazenda A não decide pedido da fazenda B', async () => {
    const { decidir, gravacoes } = montar({ ...PEDIDO, fazendaId: 'f2' });
    const resultado = await decidir({
      id: 'vaqueiro',
      equipeMaxima: [],
      vinculos: [
        {
          papel: 'usuario_fazenda',
          fazendaId: FAZENDA,
          perfil: 'vaqueiro',
          retiros: [],
          excecoes: { aprovar: 'liga' },
        },
      ],
    });
    expect(resultado).toEqual(falha({ codigo: 'sem_vinculo_com_a_fazenda' }));
    expect(gravacoes).toEqual([]);
  });

  it('vaqueiro com aprovar ligado grava a decisão', async () => {
    const { decidir, gravacoes } = montar();
    const resultado = await decidir({
      id: 'vaqueiro',
      equipeMaxima: [],
      vinculos: [
        {
          papel: 'usuario_fazenda',
          fazendaId: FAZENDA,
          perfil: 'vaqueiro',
          retiros: [],
          excecoes: { aprovar: 'liga' },
        },
      ],
    });
    expect(resultado).toEqual(sucesso({ id: PEDIDO.id, versao: 2 }));
    expect(gravacoes).toMatchObject([
      { chave: 'k1', autorId: 'vaqueiro', versaoEsperada: 1, registro: { situacao: 'aprovado' } },
    ]);
  });
});
