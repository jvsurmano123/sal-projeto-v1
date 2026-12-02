import { diaDeTeste, idDeEventoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import type { EventoNoLivro } from '@central/dominio';
import { expect, it } from 'vitest';
import type { RepositorioDeEventos } from '../campo/portas.ts';

type FatoDeTeste = { readonly valor: number };

function fato(numero: number, valor: number): EventoNoLivro<FatoDeTeste> {
  return {
    tipo: 'fato',
    cabecalho: {
      id: idDeEventoDeTeste(numero),
      diaDoFato: diaDeTeste('2026-12-02'),
      registradoEm: instanteDeTeste('2026-12-02T06:40:00-04:00'),
      autorId: 'suplementador-1',
    },
    fato: { valor },
  };
}

export function verificarContratoDoRepositorioDeEventos(criar: () => RepositorioDeEventos<FatoDeTeste>): void {
  it('fazenda sem eventos devolve o livro vazio', async () => {
    expect(await criar().lerLivro('fazenda-sem-eventos')).toEqual({ ok: true, valor: [] });
  });

  it('gravar e ler devolvem os mesmos eventos, na ordem gravada e separados por fazenda', async () => {
    const repositorio = criar();

    await repositorio.gravar('fazenda-a', fato(2, 20));
    await repositorio.gravar('fazenda-a', fato(1, 10));
    await repositorio.gravar('fazenda-b', fato(3, 30));

    expect(await repositorio.lerLivro('fazenda-a')).toEqual({ ok: true, valor: [fato(2, 20), fato(1, 10)] });
    expect(await repositorio.lerLivro('fazenda-b')).toEqual({ ok: true, valor: [fato(3, 30)] });
  });

  it('ENG-090 · gravar de novo o mesmo id não duplica e confirma como gravado', async () => {
    const repositorio = criar();

    expect(await repositorio.gravar('fazenda-a', fato(1, 10))).toEqual({ ok: true, valor: null });
    expect(await repositorio.gravar('fazenda-a', fato(1, 10))).toEqual({ ok: true, valor: null });

    expect(await repositorio.lerLivro('fazenda-a')).toEqual({ ok: true, valor: [fato(1, 10)] });
  });

  it('D-709 · correção e anulação são gravadas como eventos novos, sem mexer no original', async () => {
    const repositorio = criar();
    const original = fato(1, 10);
    const correcao: EventoNoLivro<FatoDeTeste> = {
      tipo: 'correcao',
      cabecalho: { ...original.cabecalho, id: idDeEventoDeTeste(2) },
      corrige: idDeEventoDeTeste(1),
      fato: { valor: 12 },
    };
    const anulacao: EventoNoLivro<FatoDeTeste> = {
      tipo: 'anulacao',
      cabecalho: { ...original.cabecalho, id: idDeEventoDeTeste(3) },
      anula: idDeEventoDeTeste(1),
    };

    await repositorio.gravar('fazenda-a', original);
    await repositorio.gravar('fazenda-a', correcao);
    await repositorio.gravar('fazenda-a', anulacao);

    expect(await repositorio.lerLivro('fazenda-a')).toEqual({ ok: true, valor: [original, correcao, anulacao] });
  });
}
