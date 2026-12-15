import { CODIGO_PROVISORIO_EM_MEMORIA, NOVO_CODIGO_PROVISORIO_EM_MEMORIA } from '@central/aplicacao/testes';
import type { PessoaDaFazenda, UsuarioParaAutorizar } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';
import { linkDoAcessoPeloWhatsApp, textoDoAcessoPeloWhatsApp } from '../acessoPeloWhatsApp.ts';

const EU = ADMIN_DA_FAZENDA_DE_TESTE.usuarioId;
const FAZENDA = 'f1';

const VAQUEIRO: PessoaDaFazenda = {
  id: 'vinculo-1',
  fazendaId: FAZENDA,
  usuarioId: 'vaqueiro',
  versao: 1,
  perfil: 'vaqueiro',
  retiros: [],
  excecoes: [],
  ativo: true,
};

function abrirEquipe(pessoasSemEmail: ReadonlyArray<string>) {
  const autor: UsuarioParaAutorizar = {
    id: EU,
    equipeMaxima: [],
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
  };
  return abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho: '/fazenda/f1/equipe',
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: EU } },
    fazendasDaPessoa: [
      {
        fazendaId: FAZENDA,
        nome: 'Serra Dourada',
        clienteNome: 'Agropecuária',
        papel: 'admin',
        permissoes: permissoesDaPessoaNaFazenda('admin'),
      },
    ],
    gestao: {
      autor,
      equipe: [VAQUEIRO, { ...VAQUEIRO, id: 'vinculo-2', usuarioId: EU, perfil: 'admin' }],
      nomes: [
        { usuarioId: 'vaqueiro', nome: 'Tonho Vaqueiro', papel: 'vaqueiro' },
        { usuarioId: EU, nome: 'João Ferraz', papel: 'admin' },
      ],
      retiros: [{ id: 'r1', nome: 'Barreiro' }],
    },
    acesso: { pessoasSemEmail },
  });
}

function textoDoLink(href: string | null): string {
  return decodeURIComponent((href ?? '').replace('https://wa.me/?text=', ''));
}

describe('D-986 · T-406 · acesso da pessoa sem e-mail pelo WhatsApp', () => {
  it('o link do WhatsApp leva o endereço do app e o usuário, e nunca o código', () => {
    const acesso = { enderecoDoApp: 'https://central.maxima.test/entrar', nomeDeUsuario: 'tonho.vaqueiro' };
    const href = linkDoAcessoPeloWhatsApp(acesso);
    expect(href.startsWith('https://wa.me/?text=')).toBe(true);
    expect(textoDoLink(href)).toBe(textoDoAcessoPeloWhatsApp(acesso));
    expect(textoDoLink(href)).toContain('https://central.maxima.test/entrar');
    expect(textoDoLink(href)).toContain('tonho.vaqueiro');
    expect(href).not.toMatch(/\d{6}/);
  });

  it('ao criar a pessoa, o bloco do código tem "Enviar pelo WhatsApp" sem o código', async () => {
    abrirEquipe([]);
    const titulo = await screen.findByRole('heading', { name: 'Pessoa sem e-mail' });
    const cartao = titulo.closest('section');
    if (cartao === null) throw new Error('O cartão da pessoa sem e-mail sumiu.');
    fireEvent.change(within(cartao).getByLabelText('Nome da pessoa sem e-mail'), {
      target: { value: 'Tonho Vaqueiro' },
    });
    fireEvent.click(within(cartao).getByRole('button', { name: 'Criar pessoa sem e-mail' }));
    const aviso = await within(cartao).findByRole('status');
    expect(aviso.textContent).toContain(CODIGO_PROVISORIO_EM_MEMORIA);
    const href = within(aviso).getByRole('link', { name: 'Enviar pelo WhatsApp' }).getAttribute('href');
    expect(textoDoLink(href)).toContain('tonho.vaqueiro');
    expect(textoDoLink(href)).toContain(`${window.location.origin}/entrar`);
    expect(href).not.toContain(CODIGO_PROVISORIO_EM_MEMORIA);
  });
});

describe('D-986 · T-406 · nova senha provisória na gaveta da pessoa', () => {
  it('pede confirmação com o impacto e, ao cancelar, não chama o servidor', async () => {
    const { casosDeUso } = abrirEquipe(['vaqueiro']);
    const gerar = vi.spyOn(casosDeUso.acesso.pessoasSemEmail, 'gerarNovaSenhaProvisoria');
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Tonho Vaqueiro' }));
    const gaveta = screen.getByRole('dialog');
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Gerar nova senha provisória' }));
    expect(within(gaveta).getByText(/A senha atual deixa de valer e a pessoa sai de todos os aparelhos/)).toBeTruthy();
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Cancelar' }));
    expect(gerar).not.toHaveBeenCalled();
    expect(within(gaveta).getByRole('button', { name: 'Gerar nova senha provisória' })).toBeTruthy();
  });

  it('confirmado, mostra o código novo uma vez com o WhatsApp sem o código', async () => {
    const { casosDeUso } = abrirEquipe(['vaqueiro']);
    const gerar = vi.spyOn(casosDeUso.acesso.pessoasSemEmail, 'gerarNovaSenhaProvisoria');
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Tonho Vaqueiro' }));
    const gaveta = screen.getByRole('dialog');
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Gerar nova senha provisória' }));
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Gerar e encerrar o acesso atual' }));
    const codigo = await within(gaveta).findByText(NOVO_CODIGO_PROVISORIO_EM_MEMORIA);
    const aviso = codigo.closest<HTMLElement>('[role="status"]');
    if (aviso === null) throw new Error('O bloco do código sumiu.');
    expect(gerar).toHaveBeenCalledWith({ fazendaId: FAZENDA, usuarioId: 'vaqueiro' });
    const href = within(aviso).getByRole('link', { name: 'Enviar pelo WhatsApp' }).getAttribute('href');
    expect(href).not.toContain(NOVO_CODIGO_PROVISORIO_EM_MEMORIA);
    fireEvent.click(within(aviso).getByRole('button', { name: 'Já entreguei o código' }));
    expect(within(gaveta).queryByText(NOVO_CODIGO_PROVISORIO_EM_MEMORIA)).toBeNull();
  });

  it('para quem entra com e-mail, o servidor recusa e a gaveta explica o caminho certo', async () => {
    abrirEquipe([]);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Tonho Vaqueiro' }));
    const gaveta = screen.getByRole('dialog');
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Gerar nova senha provisória' }));
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Gerar e encerrar o acesso atual' }));
    expect((await within(gaveta).findByRole('alert')).textContent).toContain(
      'Esta pessoa entra com e-mail, não com nome de usuário.',
    );
  });

  it('pessoa também em outra fazenda: a gaveta manda falar com a diretoria ou o suporte', async () => {
    const { casosDeUso } = abrirEquipe(['vaqueiro']);
    vi.spyOn(casosDeUso.acesso.pessoasSemEmail, 'gerarNovaSenhaProvisoria').mockResolvedValue({
      ok: false,
      erro: { codigo: 'pessoa_em_outra_fazenda' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Tonho Vaqueiro' }));
    const gaveta = screen.getByRole('dialog');
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Gerar nova senha provisória' }));
    expect(within(gaveta).getByText(/a saída pode levar até 1 hora/)).toBeTruthy();
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Gerar e encerrar o acesso atual' }));
    expect((await within(gaveta).findByRole('alert')).textContent).toContain('fale com a diretoria ou o suporte');
    expect(within(gaveta).queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });

  it('falha no meio da troca: a gaveta oferece tentar de novo e, na segunda vez, entrega o código', async () => {
    const { casosDeUso } = abrirEquipe(['vaqueiro']);
    vi.spyOn(casosDeUso.acesso.pessoasSemEmail, 'gerarNovaSenhaProvisoria').mockResolvedValueOnce({
      ok: false,
      erro: { codigo: 'falha_no_servidor' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Tonho Vaqueiro' }));
    const gaveta = screen.getByRole('dialog');
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Gerar nova senha provisória' }));
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Gerar e encerrar o acesso atual' }));
    expect((await within(gaveta).findByRole('alert')).textContent).toContain('gere de novo');

    fireEvent.click(within(gaveta).getByRole('button', { name: 'Tentar de novo' }));
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Gerar e encerrar o acesso atual' }));

    expect(await within(gaveta).findByText(NOVO_CODIGO_PROVISORIO_EM_MEMORIA)).toBeTruthy();
  });
});
