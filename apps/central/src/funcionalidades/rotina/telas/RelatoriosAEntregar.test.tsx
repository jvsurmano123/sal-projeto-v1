import type { LeitorDeVinculosNaFazenda } from '@central/aplicacao';
import { falha, sucesso, type AlertaDaFazenda, type Visita } from '@central/dominio';
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirRotina, CONCLUIDA, sairEVoltar } from '../testes/visitaDeTeste.ts';

const ATRASADO: AlertaDaFazenda = {
  id: 'alerta-relatorio',
  fazendaId: 'fazenda-exemplo',
  versao: 1,
  tipo: 'relatorio_atrasado',
  gravidade: 'atencao',
  titulo: 'Relatório da visita atrasado',
  detalhe: 'Visita concluída em 23/11/2026',
  abertoEm: '2026-12-01T12:00:00Z',
  situacao: 'aberto',
  justificativa: null,
  tratadoPor: null,
  tratadoEm: null,
};

function visitaDe(dia: string, resto: Partial<Visita> = {}): Visita {
  return { ...CONCLUIDA, id: `visita-${dia}`, dia, ...resto };
}

async function cartao(titulo: string) {
  const secao = (await screen.findByRole('heading', { name: titulo })).closest('section');
  if (secao === null) throw new Error(`o cartão ${titulo} sumiu`);
  return within(secao);
}

describe('SAA-267 · Meu dia mostra os relatórios a entregar', () => {
  it('desde o check-out, do mais urgente ao mais folgado, e a linha abre o relatório', async () => {
    abrirRotina('/meu-dia', {
      gestao: {
        visitas: [
          visitaDe('2026-12-02'),
          visitaDe('2026-11-25'),
          visitaDe('2026-11-23'),
          visitaDe('2026-12-01', { situacao: 'em_andamento', checkoutEm: null }),
        ],
        alertas: [ATRASADO],
      },
    });
    const relatorios = await cartao('Relatórios a entregar');
    const linhas = await relatorios.findAllByRole('link');
    expect(linhas.map(({ textContent }) => textContent)).toEqual([
      expect.stringMatching(/Fazenda Exemplo.*Visita de 23\/11.*Atrasado há 2 dias/),
      expect.stringMatching(/Visita de 25\/11.*Vence hoje/),
      expect.stringMatching(/Visita de 02\/12.*Vence em 7 dias/),
    ]);
    expect(linhas[0]?.getAttribute('href')).toBe('/visitas/visita-2026-11-23/relatorio');
    expect((await cartao('Entregas atrasadas')).getByText('Nenhuma entrega atrasada.')).toBeTruthy();
  });

  it('entregou, sai da lista, mesmo com o alerta antigo ainda aberto', async () => {
    const aberta = abrirRotina('/meu-dia', { gestao: { alertas: [ATRASADO] } });
    await (await cartao('Relatórios a entregar')).findByRole('link');
    await aberta.casosDeUso.gestao.entregarRelatorioDaVisita?.({
      fazendaId: 'fazenda-exemplo',
      visitaId: 'visita-1',
      entregaId: 'e1',
    });
    await sairEVoltar(aberta, '/meu-dia');
    expect(await screen.findByText('Nenhum relatório pendente.')).toBeTruthy();
    expect((await cartao('Entregas atrasadas')).getByText('Nenhuma entrega atrasada.')).toBeTruthy();
  });

  it('aparece para o responsável mesmo quando outra pessoa fez a visita', async () => {
    const visitas = [{ ...CONCLUIDA, consultorId: 'outra' }];
    abrirRotina('/meu-dia', { gestao: { visitas } });
    expect(await (await cartao('Relatórios a entregar')).findByRole('link')).toBeTruthy();
  });

  it('o secundário vê só o relatório da visita que ele fez', async () => {
    abrirRotina('/meu-dia', {
      papel: 'consultor_secundario',
      gestao: { visitas: [CONCLUIDA, visitaDe('2026-11-20', { consultorId: 'outra' })] },
    });
    expect(await (await cartao('Relatórios a entregar')).findAllByRole('link')).toHaveLength(1);
  });

  it('lê os vínculos num pedido só, mesmo com várias fazendas pendentes', async () => {
    const vinculos = ['fazenda-exemplo', 'fazenda-aurora'].map((fazendaId) => ({
      papel: 'consultor_responsavel' as const,
      fazendaId,
    }));
    const lerUsuarioNaFazenda = vi.fn<LeitorDeVinculosNaFazenda['lerUsuarioNaFazenda']>((id) =>
      Promise.resolve(sucesso({ id, vinculos, equipeMaxima: [] })),
    );
    const deOutra = ['fazenda-aurora', 'fazenda-sem-vinculo'].map((fazendaId) =>
      visitaDe('2026-11-30', { id: fazendaId, fazendaId, consultorId: 'outra' }),
    );
    abrirRotina('/meu-dia', { gestao: { visitas: [CONCLUIDA, ...deOutra] }, vinculos: { lerUsuarioNaFazenda } });
    expect(await (await cartao('Relatórios a entregar')).findAllByRole('link')).toHaveLength(2);
    expect(lerUsuarioNaFazenda).toHaveBeenCalledTimes(1);
  });

  it('se a lista não abre, o resto do dia continua e dá para tentar de novo', async () => {
    abrirRotina('/meu-dia', {
      gestao: { alertas: [ATRASADO] },
      vinculos: { lerUsuarioNaFazenda: () => Promise.resolve(falha({ codigo: 'sem_conexao' })) },
    });
    const relatorios = await cartao('Relatórios a entregar');
    expect(await relatorios.findByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect((await cartao('Entregas atrasadas')).getByText('Relatório da visita atrasado')).toBeTruthy();
  });
});
