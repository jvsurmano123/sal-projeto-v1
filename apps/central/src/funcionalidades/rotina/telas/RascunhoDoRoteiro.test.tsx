import type { Visita } from '@central/dominio';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { abrirRotina, CM_POR_CABECA, EM_ANDAMENTO, resposta, roteiroDeTeste } from '../testes/visitaDeTeste.ts';

const EM_BRANCO: Visita = { ...EM_ANDAMENTO, roteiro: [] };
const PELO_CELULAR: Visita = {
  ...EM_ANDAMENTO,
  roteiro: [
    resposta('espaco', { resposta: 'ok', observacao: 'Pelo celular', medidas: [{ pastoId: null, valor: 40 }] }),
  ],
};
const ESCALA = {
  ...CM_POR_CABECA,
  id: 'invasoras',
  pergunta: 'Invasoras no pasto',
  medida: { forma: 'escala', unidade: '', alvo: { sentido: 'maximo', valor: 2 } },
} as const;

function abrir(visita: Visita, id = EM_ANDAMENTO.consultorId, item: typeof CM_POR_CABECA = CM_POR_CABECA) {
  const vinculos = [{ papel: 'consultor_responsavel' as const, fazendaId: 'fazenda-exemplo' }];
  return abrirRotina('/visitas/visita-1', {
    gestao: { visitas: [visita] },
    relatorios: { roteiros: [roteiroDeTeste('roteiro-1', [item])] },
    vinculos: { lerUsuarioNaFazenda: () => Promise.resolve({ ok: true, valor: { id, vinculos, equipeMaxima: [] } }) },
  });
}

async function digitarSemSalvar() {
  fireEvent.change(await screen.findByLabelText('Valor (cm)'), { target: { value: '22,5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Problema' }));
  fireEvent.change(screen.getByLabelText('O que você viu (opcional)'), { target: { value: 'Cocho curto' } });
}

async function gravada({ casosDeUso }: ReturnType<typeof abrir>) {
  const lida = await casosDeUso.gestao.lerVisita('visita-1');
  return lida.ok ? lida.valor?.roteiro[0] : undefined;
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('SAA-267 · resposta do roteiro ainda não salva', () => {
  it('volta depois de recarregar, é salva, e o navegador fica limpo', async () => {
    abrir(EM_BRANCO);
    await digitarSemSalvar();
    cleanup();
    const segunda = abrir(EM_BRANCO);
    expect(await screen.findByLabelText('Valor (cm)')).toHaveProperty('value', '22,5');
    expect(screen.getByLabelText('O que você viu (opcional)')).toHaveProperty('value', 'Cocho curto');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar roteiro' }));
    await waitFor(() => {
      expect(window.localStorage.length).toBe(0);
    });
    expect(await gravada(segunda)).toMatchObject({ resposta: 'problema', observacao: 'Cocho curto' });
    expect(screen.queryByRole('region', { name: /Duas respostas/ })).toBeNull();
  });

  it('não aparece para outra pessoa no mesmo navegador', async () => {
    abrir(EM_BRANCO);
    await digitarSemSalvar();
    cleanup();
    abrir(EM_BRANCO, 'outra-pessoa');
    expect(await screen.findByLabelText('Valor (cm)')).toHaveProperty('value', '');
  });

  it('não cobre a resposta mais nova que chegou: mostra as duas e a pessoa escolhe a dela', async () => {
    abrir(EM_BRANCO);
    await digitarSemSalvar();
    cleanup();
    const segunda = abrir(PELO_CELULAR);
    const duas = within(await screen.findByRole('region', { name: 'Duas respostas de Espaço de cocho' }));
    expect(duas.getByText('Chegou: Ok · 40 cm · Pelo celular')).toBeTruthy();
    expect(duas.getByText('A sua: Problema · 22,5 cm · Cocho curto')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar roteiro' })).toHaveProperty('disabled', true);
    fireEvent.click(duas.getByRole('button', { name: 'Usar a minha' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar roteiro' }));
    await waitFor(async () => {
      expect(await gravada(segunda)).toMatchObject({ resposta: 'problema', observacao: 'Cocho curto' });
    });
  });

  it('ficar com a que chegou apaga o rascunho e não envia nada', async () => {
    abrir(EM_BRANCO);
    await digitarSemSalvar();
    cleanup();
    const segunda = abrir(PELO_CELULAR);
    fireEvent.click(await screen.findByRole('button', { name: 'Ficar com a que chegou' }));
    await waitFor(() => {
      expect(window.localStorage.length).toBe(0);
    });
    expect(await gravada(segunda)).toMatchObject({ resposta: 'ok', observacao: 'Pelo celular' });
  });
});

describe('SAA-267 · medida em escala', () => {
  it('oferece de 0 a 5, avisa acima do alvo, deixa desmarcar e guarda o nível, inclusive zero', async () => {
    const aberta = abrir(EM_BRANCO, EM_ANDAMENTO.consultorId, ESCALA);
    const escala = within((await screen.findByRole('button', { name: 'Nível 0' })).parentElement ?? document.body);
    expect(escala.getAllByRole('button').map(({ textContent }) => textContent)).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(screen.getByText('Alvo: nível 2 ou menos')).toBeTruthy();
    fireEvent.click(escala.getByRole('button', { name: 'Nível 4' }));
    expect(escala.getByRole('button', { pressed: true }).textContent).toBe('4');
    expect(screen.getByText('Acima do alvo')).toBeTruthy();
    fireEvent.click(escala.getByRole('button', { name: 'Nível 4' }));
    expect(escala.queryByRole('button', { pressed: true })).toBeNull();
    fireEvent.click(escala.getByRole('button', { name: 'Nível 0' }));
    expect(screen.queryByText('Acima do alvo')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ok' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar roteiro' }));
    await waitFor(async () => {
      expect((await gravada(aberta))?.medidas).toEqual([{ pastoId: null, valor: 0 }]);
    });
  });
});
