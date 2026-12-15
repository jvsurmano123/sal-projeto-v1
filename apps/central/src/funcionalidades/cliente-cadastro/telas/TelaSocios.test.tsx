import { falha } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { criarSociosDoClienteEmMemoria } from '../../../plataforma/memoria/sociosDoClienteEmMemoria.ts';
import type { LigacaoDosSocios } from '../portas.ts';

const CAMINHO = '/fazendas/fazenda-exemplo/socios';

function cadastro() {
  return criarSociosDoClienteEmMemoria({
    socios: [
      { socioId: 'socio-1', nome: 'Carlos Mendes', usuarioId: null, pessoa: null },
      { socioId: 'socio-2', nome: 'Helena Mendes', usuarioId: 'usuario-helena', pessoa: 'Helena M.' },
    ],
    pessoas: [
      { usuarioId: 'usuario-carlos', nome: 'Carlos Augusto' },
      { usuarioId: 'usuario-helena', nome: 'Helena M.' },
    ],
  });
}

function abrir(sociosDoCliente: LigacaoDosSocios) {
  abrirComoPapel('consultor', CAMINHO, { sociosDoCliente });
}

describe('T-286 · D-1042 · sócios do cliente ligados a pessoas', () => {
  it('lista cada sócio do cadastro com a pessoa ligada e explica o efeito', async () => {
    abrir(cadastro());
    const lista = await screen.findByRole('list', { name: 'Sócios do cliente' });
    expect(within(lista).getAllByRole('listitem')).toHaveLength(2);
    expect(within(lista).getByText('Sem pessoa ligada')).toBeTruthy();
    expect(within(lista).getByText('Ligado a Helena M.')).toBeTruthy();
    expect(screen.getByText(/O sócio ligado vê R\$, o PBC e aprova como dono/)).toBeTruthy();
  });

  it('ligar uma pessoa chama a porta e mostra a pessoa ligada', async () => {
    const socios = cadastro();
    const ligar = vi.spyOn(socios, 'ligar');
    abrir(socios);
    const escolha = await screen.findByLabelText('Pessoa para Carlos Mendes');
    expect(screen.getByRole('button', { name: 'Ligar Carlos Mendes' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(escolha, { target: { value: 'usuario-carlos' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ligar Carlos Mendes' }));
    expect(await screen.findByText('Ligado a Carlos Augusto')).toBeTruthy();
    expect(ligar).toHaveBeenCalledWith({ socioId: 'socio-1', usuarioId: 'usuario-carlos' });
  });

  it('desligar volta a "Sem pessoa ligada"', async () => {
    const socios = cadastro();
    const ligar = vi.spyOn(socios, 'ligar');
    abrir(socios);
    fireEvent.click(await screen.findByRole('button', { name: 'Desligar Helena Mendes' }));
    await waitFor(() => {
      expect(screen.getAllByText('Sem pessoa ligada')).toHaveLength(2);
    });
    expect(screen.queryByText('Ligado a Helena M.')).toBeNull();
    expect(ligar).toHaveBeenCalledWith({ socioId: 'socio-2', usuarioId: null });
  });

  it('42501 · quem não cuida do cliente vê a recusa', async () => {
    abrir({ ...cadastro(), ler: () => Promise.resolve(falha({ codigo: 'sem_permissao' })) });
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Só o consultor responsável, o gestor da região e a diretoria ligam os sócios.',
    );
    expect(screen.queryByRole('list', { name: 'Sócios do cliente' })).toBeNull();
  });

  it('pessoa recusada pelo banco mostra o motivo e nada muda', async () => {
    abrir({ ...cadastro(), ligar: () => Promise.resolve(falha({ codigo: 'pessoa_fora_do_cliente' })) });
    fireEvent.change(await screen.findByLabelText('Pessoa para Carlos Mendes'), {
      target: { value: 'usuario-carlos' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ligar Carlos Mendes' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Esta pessoa não pode ser sócia');
    expect(screen.getAllByText('Sem pessoa ligada')).toHaveLength(1);
  });

  it('sem sócios no cadastro mostra o vazio', async () => {
    abrir(criarSociosDoClienteEmMemoria());
    expect(await screen.findByRole('heading', { name: 'Nenhum sócio no cadastro' })).toBeTruthy();
  });

  it('a tela aparece no grupo Cadastro, depois de Contrato', async () => {
    abrir(cadastro());
    await screen.findByRole('list', { name: 'Sócios do cliente' });
    const links = screen.getAllByRole('link').map((link) => link.textContent);
    expect(links.indexOf('Sócios')).toBe(links.indexOf('Contrato') + 1);
  });
});
