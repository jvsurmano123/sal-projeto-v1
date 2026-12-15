import type { DadosDasConfiguracoesDaTelaDeCadastro, PedidoDeSalvarConfiguracaoDaFazenda } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const CONFIGURACOES: DadosDasConfiguracoesDaTelaDeCadastro = {
  fazenda: 'Fazenda Boa Vista',
  pesoDoSacoKg: 30,
  capacidadeDoVeiculoKg: 6000,
  racas: ['Nelore', 'Angus'],
};

function abrirComGravador(recusa?: string) {
  const salvos: PedidoDeSalvarConfiguracaoDaFazenda[] = [];
  const paginaDoCliente = {
    ...paginaDoClienteDeExemplo,
    cadastro: {
      ...paginaDoClienteDeExemplo.cadastro,
      configuracoes: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo: CONFIGURACOES })),
      gravacaoDasConfiguracoes: {
        salvar: (pedido: PedidoDeSalvarConfiguracaoDaFazenda) => {
          salvos.push(pedido);
          return Promise.resolve(recusa === undefined ? sucesso(null) : falha({ codigo: recusa }));
        },
      },
    },
  };
  abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/configuracoes', { paginaDoCliente });
  return { salvos };
}

async function preencher(peso: string, capacidade: string) {
  fireEvent.change(await screen.findByLabelText('Peso padrão do saco'), { target: { value: peso } });
  fireEvent.change(screen.getByLabelText('Capacidade do veículo'), { target: { value: capacidade } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar configurações' }));
}

describe('T-284 · configurações da fazenda com o Núcleo', () => {
  it('E8 · salvar manda o peso e a capacidade em kg, a mesma unidade da tela do dono', async () => {
    const { salvos } = abrirComGravador();
    await preencher('40', '6000');
    expect(await screen.findByText('Configurações salvas.')).toBeTruthy();
    expect(salvos).toEqual([{ fazendaId: 'fazenda-exemplo', pesoDoSacoKg: 40, capacidadeDoVeiculoKg: 6000 }]);
  });

  it('E8 · mostra a capacidade lida em kg e o equivalente em sacos só como apoio', async () => {
    abrirComGravador();
    expect(await screen.findByDisplayValue('6000')).toBeTruthy();
    expect(screen.getByText('≈ 200 sacos de 30 kg')).toBeTruthy();
  });

  it('E8 · capacidade em branco grava vazia, sem inventar número', async () => {
    const { salvos } = abrirComGravador();
    await preencher('40', '');
    expect(await screen.findByText('Configurações salvas.')).toBeTruthy();
    expect(salvos).toEqual([{ fazendaId: 'fazenda-exemplo', pesoDoSacoKg: 40, capacidadeDoVeiculoKg: null }]);
  });

  it('a recusa por perfil aparece com o caminho de saída', async () => {
    abrirComGravador('acao_fora_do_perfil');
    await preencher('40', '150');
    expect(
      await screen.findByText('Só o administrador da fazenda ou o consultor responsável muda estas configurações.'),
    ).toBeTruthy();
  });

  it('não grava valor inválido', async () => {
    const { salvos } = abrirComGravador();
    await preencher('0', '150');
    expect(screen.getByText('Informe o peso do saco em kg (maior que zero).')).toBeTruthy();
    expect(salvos).toEqual([]);
  });

  it('as raças vêm só leitura do cadastro do rebanho', async () => {
    abrirComGravador();
    expect(await screen.findByText('As raças vêm do cadastro do rebanho e ainda não mudam por aqui.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Adicionar raça' })).toBeNull();
  });
});
