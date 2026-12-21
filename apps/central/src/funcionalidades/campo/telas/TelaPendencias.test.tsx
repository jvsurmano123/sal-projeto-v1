import { criarLancarNoCampo, type CasosDeUsoDoCampo, type CofreDoCampo } from '@central/aplicacao';
import { AGORA_NO_CAMPO, criarCofreDoCampoEmMemoria, criarRelogioEmMemoria } from '@central/aplicacao/testes';
import { falha, sucesso, type FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ProvedorDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { rotasDoCampo } from '../rotas.tsx';
import { criarCampoDeTeste, IDS_DO_CAMPO as I } from '../testes/renderizarNoCampo.tsx';

const OUTRO = '01900000-0000-4000-8018-000000000099';
const PACOTE = pacoteDoCampoDeTeste({ versoes: {} });
const FATO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 6,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};
const TEMA = readFileSync(resolve(process.cwd(), '../../packages/ui/src/tema.css'), 'utf8');
const ESPACO = Number(/--spacing:\s*([\d.]+)rem/.exec(TEMA)?.[1]) * 16;
const px = (classe: string, prefixo: string) =>
  Number(new RegExp(`\\b${prefixo}-(\\d+)\\b`).exec(classe)?.[1]) * ESPACO;
type Ajustes = Partial<Pick<CasosDeUsoDoCampo, 'sincronizarCampo' | 'descartarDoCampo'>>;
type Resultado = Awaited<ReturnType<CasosDeUsoDoCampo['sincronizarCampo']>>;

async function filaCom(
  autores: ReadonlyArray<string> = [I.usuario],
  situacao: 'aguardando_envio' | 'recusado' = 'aguardando_envio',
): Promise<CofreDoCampo> {
  const cofre = criarCofreDoCampoEmMemoria();
  await cofre.guardarPacote(PACOTE);
  let n = 0;
  const lancar = criarLancarNoCampo({
    cofre,
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: { gerar: () => `01900000-0000-7000-9000-${String((n += 1)).padStart(12, '0')}` },
  });
  for (const autorId of autores) {
    const resultado = await lancar({
      usuario: { ...usuarioDoCampo('admin'), id: autorId },
      autorNome: 'Operador',
      fazendaId: I.fazenda,
      diaFato: HOJE_NO_CAMPO,
      fato: FATO,
    });
    expect(resultado.ok).toBe(true);
  }
  if (situacao === 'recusado')
    await cofre.marcar(
      (await cofre.lerFila(I.fazenda)).map(({ lancamento }) => ({
        id: lancamento.id,
        situacao: 'recusado' as const,
        erro: null,
        enviadoEm: '2026-12-03T14:05:00.000Z',
      })),
    );
  return cofre;
}

function abrir(cofre: CofreDoCampo, { online = false, ...ajustes }: Ajustes & { readonly online?: boolean } = {}) {
  const { campo } = criarCampoDeTeste({ cofre, perfil: 'admin', pacote: PACOTE, online });
  const router = createMemoryRouter(rotasDoCampo(), { initialEntries: [`/campo/${I.fazenda}/pendencias`] });
  return render(
    <ProvedorDoCampo campo={{ ...campo, ...ajustes }}>
      <RouterProvider router={router} />
    </ProvedorDoCampo>,
  );
}

describe('T-592 parte 1 · Pendências de envio', () => {
  it('offline mostra aviso neutro, um único Exportar acima da fila de outras pessoas e sem FaixaDoResumo', async () => {
    abrir(await filaCom([I.usuario, OUTRO]), { online: false });
    const aviso = await screen.findByText('Tudo guardado. Enviamos sozinhos quando o sinal voltar.');
    expect(aviso.getAttribute('role')).toBe('status');
    expect(aviso.className).toContain('border-status-offline');
    expect(aviso.className).toContain('bg-status-offline-soft');
    expect(aviso.className).toContain('text-status-offline');
    expect(aviso.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Pendências de envio' })).toBeTruthy();
    expect(screen.getByText('Na ordem em que vão subir')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Enviar agora|Sem sinal: envia/ })).toBeNull();
    expect(screen.queryByText(/^\d+ aguardando/)).toBeNull();
    const exportar = screen.getAllByRole('button', { name: /Exportar pendências/ });
    expect(exportar).toHaveLength(1);
    expect(exportar[0]?.textContent).toContain('Exportar pendências (arquivo)');
    expect(document.getElementById('conteudo')?.contains(exportar[0] ?? null)).toBe(true);
    const secaoDeOutros = screen.getByRole('region', { name: /Lançamentos de / });
    expect((exportar[0]?.compareDocumentPosition(secaoDeOutros) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('online mostra Enviando… e Enviar agora com 64 px, aria sem disabled e guarda contra duplo clique', async () => {
    let chamadas = 0;
    let liberar: (() => void) | undefined;
    abrir(await filaCom([OUTRO]), {
      online: true,
      sincronizarCampo: () => {
        chamadas += 1;
        if (chamadas > 1) return Promise.resolve(sucesso(null));
        return new Promise<Resultado>((resolve) => {
          liberar = () => {
            resolve(sucesso(null));
          };
        });
      },
    });
    const enviando = await screen.findByRole('button', { name: 'Enviando…' });
    expect([
      enviando.getAttribute('aria-disabled'),
      enviando.getAttribute('aria-busy'),
      enviando.hasAttribute('disabled'),
    ]).toEqual(['true', 'true', false]);
    expect(px(enviando.className, 'h')).toBe(64);
    expect(enviando.querySelector('svg')?.getAttribute('class')).toContain('motion-safe:animate-spin');
    fireEvent.click(enviando);
    expect(chamadas).toBe(1);
    liberar?.();
    const enviar = await screen.findByRole('button', { name: 'Enviar agora' });
    expect(px(enviar.className, 'h')).toBe(64);
    fireEvent.click(enviar);
    await waitFor(() => {
      expect(chamadas).toBe(2);
    });
  });

  it('online com falha mostra o aviso acima do botão Enviar agora', async () => {
    abrir(await filaCom([I.usuario]), {
      online: true,
      sincronizarCampo: () => Promise.resolve(falha({ codigo: 'sem_conexao' })),
    });
    const falhou = await screen.findByText('O envio falhou. Tenta de novo sozinho; você pode tentar agora.');
    const enviar = await screen.findByRole('button', { name: 'Enviar agora' });
    expect(falhou.className).toContain('text-status-danger');
    expect(falhou.nextElementSibling).toBe(enviar);
  });

  it('mede scroll-padding-top sem ResizeObserver, ajusta no resize e restaura a folga ao desmontar', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    let altura = 96;
    const retangulo = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ): DOMRect {
      const height = this.classList.contains('sticky') ? altura : 0;
      return { height, width: 0, top: 0, left: 0, bottom: 0, right: 0, x: 0, y: 0, toJSON: () => ({}) };
    });
    document.documentElement.style.scrollPaddingTop = '4px';
    const tela = abrir(await filaCom([I.usuario]));
    await screen.findByRole('heading', { level: 1, name: 'Pendências de envio' });
    expect(document.querySelector('.sticky.top-0.z-20')).not.toBeNull();
    expect(document.getElementById('titulo-tela')?.getAttribute('tabindex')).toBe('-1');
    expect(document.documentElement.style.scrollPaddingTop).toBe('96px');
    altura = 120;
    window.dispatchEvent(new Event('resize'));
    expect(document.documentElement.style.scrollPaddingTop).toBe('120px');
    tela.unmount();
    expect(document.documentElement.style.scrollPaddingTop).toBe('4px');
    document.documentElement.style.scrollPaddingTop = '';
    retangulo.mockRestore();
    vi.unstubAllGlobals();
  });
});
