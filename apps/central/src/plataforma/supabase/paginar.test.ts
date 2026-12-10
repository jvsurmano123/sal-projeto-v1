import { describe, expect, it } from 'vitest';
import { falha, sucesso } from '@central/dominio';
import { paginar, TAMANHO_DA_PAGINA } from './paginar.ts';

function paginas(total: number) {
  const chamadas: Array<{ de: number; ate: number }> = [];
  const buscar = (de: number, ate: number) => {
    chamadas.push({ de, ate });
    const linhas = Array.from({ length: Math.max(0, Math.min(ate, total - 1) - de + 1) }, (_, indice) => de + indice);
    return Promise.resolve(sucesso(linhas));
  };
  return { buscar, chamadas };
}

describe('D-844 · a consulta do relatório pagina em vez de cortar em 1.000 linhas', () => {
  it('uma página só, sem segunda chamada', async () => {
    const { buscar, chamadas } = paginas(10);
    const lidas = await paginar(buscar, TAMANHO_DA_PAGINA);
    expect(lidas.ok && lidas.valor).toHaveLength(10);
    expect(chamadas).toHaveLength(1);
  });

  it('duas páginas cheias e uma parcial: lê tudo e para na parcial', async () => {
    const total = TAMANHO_DA_PAGINA * 2 + 7;
    const { buscar, chamadas } = paginas(total);
    const lidas = await paginar(buscar, TAMANHO_DA_PAGINA);
    expect(lidas.ok && lidas.valor).toHaveLength(total);
    expect(chamadas).toEqual([
      { de: 0, ate: TAMANHO_DA_PAGINA - 1 },
      { de: TAMANHO_DA_PAGINA, ate: TAMANHO_DA_PAGINA * 2 - 1 },
      { de: TAMANHO_DA_PAGINA * 2, ate: TAMANHO_DA_PAGINA * 3 - 1 },
    ]);
  });

  it('página exatamente cheia pede a próxima, que vem vazia, e termina', async () => {
    const { buscar, chamadas } = paginas(TAMANHO_DA_PAGINA);
    const lidas = await paginar(buscar, TAMANHO_DA_PAGINA);
    expect(lidas.ok && lidas.valor).toHaveLength(TAMANHO_DA_PAGINA);
    expect(chamadas).toHaveLength(2);
  });

  it('falha de uma página interrompe e devolve a falha', async () => {
    let chamada = 0;
    const lidas = await paginar(() => {
      chamada += 1;
      return Promise.resolve(
        chamada === 1 ? sucesso(Array.from({ length: TAMANHO_DA_PAGINA }, (_, i) => i)) : falha('sem_conexao'),
      );
    }, TAMANHO_DA_PAGINA);
    expect(lidas.ok).toBe(false);
  });
});
