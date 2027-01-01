import type { ItemDoRoteiro, Visita } from '@central/dominio';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA, CONSULTOR_DE_TESTE } from '../../../app/cenarioDeTeste';

const AGUADAS: ItemDoRoteiro = { item: 'Aguadas', resposta: null, observacao: '' };
const CERCAS: ItemDoRoteiro = { item: 'Cercas', resposta: null, observacao: 'Ver a divisa' };
const COCHO: ItemDoRoteiro = {
  item: 'Cocho limpo',
  resposta: 'ok',
  observacao: '',
  doCelular: { itemId: 'cocho', fotoRef: null, em: '2026-12-01T12:00:00Z' },
};

const CONCLUIDA: Visita = {
  id: 'visita-2',
  fazendaId: 'fazenda-exemplo',
  versao: 4,
  consultorId: CONSULTOR_DE_TESTE.usuarioId,
  dia: '2026-12-01',
  hora: '07:30:00',
  objetivo: 'Visita mensal',
  situacao: 'concluida',
  roteiro: [AGUADAS, CERCAS, COCHO],
  kmInicial: 100,
  kmFinal: 160,
  checkinEm: '2026-12-01T11:00:00Z',
  checkoutEm: '2026-12-01T19:00:00Z',
  relatorio: 'Aguadas boas.',
  motivo: null,
};
const EM_ANDAMENTO: Visita = { ...CONCLUIDA, situacao: 'em_andamento', kmFinal: null, checkoutEm: null };

function abrir(visita: Visita, caminho = '') {
  const { casosDeUso } = abrirComoPapel('consultor', `/visitas/visita-2${caminho}`, {
    flags: CENTRAL_COMPLETA,
    gestao: { visitas: [visita] },
  });
  const { gestao } = casosDeUso;
  return {
    gravada: async () => {
      const lida = await gestao.lerVisita('visita-2');
      return lida.ok ? lida.valor : null;
    },
    gravarForaDaTela: (relatorio: string) =>
      gestao.enviarVisita({ chave: 'outra', id: 'visita-2', comando: { tipo: 'salvar_relatorio', relatorio } }),
  };
}

async function escreverESalvar(value: string) {
  fireEvent.change(await screen.findByLabelText('Texto do relatório'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar relatório' }));
}

describe('SAA-263 · T-104 · um roteiro só quando o celular respondeu', () => {
  it('não mostra nem conta o item vazio do escritório, e salvar não o apaga', async () => {
    const { gravada } = abrir(EM_ANDAMENTO);
    fireEvent.click(await screen.findByRole('button', { name: /Cocho limpo/ }));
    expect(screen.queryByText('Aguadas')).toBeNull();
    expect(screen.getAllByText('1 de 2')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText('Observação'), { target: { value: 'Lavado hoje' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar roteiro' }));
    await waitFor(async () => {
      expect((await gravada())?.roteiro).toEqual([AGUADAS, CERCAS, { ...COCHO, observacao: 'Lavado hoje' }]);
    });
  });

  it('apagar a observação do item do escritório não faz o item sumir da tela', async () => {
    abrir(EM_ANDAMENTO);
    fireEvent.change(await screen.findByLabelText('Observação'), { target: { value: '' } });
    expect(screen.getByRole('group', { name: 'Resposta de Cercas' })).toBeTruthy();
  });

  it('sem resposta do celular, o roteiro do escritório aparece inteiro', async () => {
    abrir({ ...EM_ANDAMENTO, roteiro: [AGUADAS, CERCAS] });
    expect(await screen.findByText('Aguadas')).toBeTruthy();
    expect(screen.getAllByText('0 de 2')).toHaveLength(2);
  });

  it('o relatório conta só os itens que aparecem', async () => {
    abrir(CONCLUIDA, '/relatorio');
    expect(await screen.findByText('Roteiro · 2 itens')).toBeTruthy();
    expect(screen.getByText('2 itens')).toBeTruthy();
  });
});

describe('SAA-263 · T-105 · a observação que chega com o relatório aberto', () => {
  it('fica junto do texto editado, também no salvamento seguinte', async () => {
    const { gravada, gravarForaDaTela } = abrir(CONCLUIDA, '/relatorio');
    await screen.findByLabelText('Texto do relatório');
    await gravarForaDaTela('Aguadas boas.\nCocho vazio');
    await escreverESalvar('Aguadas ótimas.');
    expect(await screen.findByText('Gravado.')).toBeTruthy();
    expect((await gravada())?.relatorio).toBe('Aguadas ótimas.\nCocho vazio');
    expect(screen.getByLabelText('Texto do relatório')).toHaveProperty('value', 'Aguadas ótimas.\nCocho vazio');

    await gravarForaDaTela('Aguadas ótimas.\nCocho vazio\nCerca caída');
    await escreverESalvar('Tudo revisto.\nCocho vazio');
    await waitFor(async () => {
      expect((await gravada())?.relatorio).toBe('Tudo revisto.\nCocho vazio\nCerca caída');
    });
  });

  it('se o texto foi reescrito em outro lugar, avisa, não grava por cima e guarda o digitado', async () => {
    const { gravada, gravarForaDaTela } = abrir(CONCLUIDA, '/relatorio');
    await screen.findByLabelText('Texto do relatório');
    await gravarForaDaTela('Texto de outra tela');
    await escreverESalvar('O meu texto');
    expect((await screen.findByRole('alert')).textContent).toContain('O relatório mudou em outro lugar');
    expect((await gravada())?.relatorio).toBe('Texto de outra tela');
    expect(screen.getByLabelText('Texto do relatório')).toHaveProperty('value', 'O meu texto');
  });

  it('o que foi digitado durante o salvamento não se perde nem apaga a observação', async () => {
    const { gravada, gravarForaDaTela } = abrir(CONCLUIDA, '/relatorio');
    await screen.findByLabelText('Texto do relatório');
    await gravarForaDaTela('Aguadas boas.\nCocho vazio');
    await escreverESalvar('Primeira');
    fireEvent.change(screen.getByLabelText('Texto do relatório'), { target: { value: 'Primeira e segunda' } });
    expect(await screen.findByText('Gravado.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar relatório' }));
    await waitFor(async () => {
      expect((await gravada())?.relatorio).toBe('Primeira e segunda\nCocho vazio');
    });
  });
});
