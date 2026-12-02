import { diaDeTeste, idDeEventoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import type { EventoNoLivro } from '@central/dominio';
import { expect, it } from 'vitest';
import type { RepositorioDeEventos } from '../campo/portas.ts';

type FatoDeTeste = { readonly valor: number };

type CriarRepositorio = () => RepositorioDeEventos<FatoDeTeste>;

const NUMERO_DO_SEGUNDO = 2;

const NUMERO_DO_DE_OUTRA_FAZENDA = 3;

const NUMERO_DA_CORRECAO = 4;

const NUMERO_DA_ANULACAO = 5;

const CABECALHO = {
  diaDoFato: diaDeTeste('2026-12-02'),
  registradoEm: instanteDeTeste('2026-12-02T06:40:00-04:00'),
  autorId: 'suplementador-1',
};

const PRIMEIRO: EventoNoLivro<FatoDeTeste> = {
  tipo: 'fato',
  cabecalho: { ...CABECALHO, id: idDeEventoDeTeste(1) },
  fato: { valor: 10 },
};

const SEGUNDO: EventoNoLivro<FatoDeTeste> = {
  tipo: 'fato',
  cabecalho: { ...CABECALHO, id: idDeEventoDeTeste(NUMERO_DO_SEGUNDO) },
  fato: { valor: 20 },
};

const DE_OUTRA_FAZENDA: EventoNoLivro<FatoDeTeste> = {
  tipo: 'fato',
  cabecalho: { ...CABECALHO, id: idDeEventoDeTeste(NUMERO_DO_DE_OUTRA_FAZENDA) },
  fato: { valor: 30 },
};

const CORRECAO_DO_PRIMEIRO: EventoNoLivro<FatoDeTeste> = {
  tipo: 'correcao',
  cabecalho: { ...CABECALHO, id: idDeEventoDeTeste(NUMERO_DA_CORRECAO) },
  corrige: PRIMEIRO.cabecalho.id,
  fato: { valor: 12 },
};

const ANULACAO_DO_PRIMEIRO: EventoNoLivro<FatoDeTeste> = {
  tipo: 'anulacao',
  cabecalho: { ...CABECALHO, id: idDeEventoDeTeste(NUMERO_DA_ANULACAO) },
  anula: PRIMEIRO.cabecalho.id,
};

const GRAVADO = { ok: true, valor: null };

function livroCom(...eventos: ReadonlyArray<EventoNoLivro<FatoDeTeste>>) {
  return { ok: true, valor: eventos };
}

function verificarLivroVazio(criar: CriarRepositorio): void {
  it('fazenda sem eventos devolve o livro vazio', async () => {
    expect(await criar().lerLivro('fazenda-sem-eventos')).toEqual(livroCom());
  });
}

function verificarOrdemEFazenda(criar: CriarRepositorio): void {
  it('gravar e ler devolvem os mesmos eventos, na ordem gravada e separados por fazenda', async () => {
    const repositorio = criar();

    await repositorio.gravar('fazenda-a', SEGUNDO);
    await repositorio.gravar('fazenda-a', PRIMEIRO);
    await repositorio.gravar('fazenda-b', DE_OUTRA_FAZENDA);

    expect(await repositorio.lerLivro('fazenda-a')).toEqual(livroCom(SEGUNDO, PRIMEIRO));
    expect(await repositorio.lerLivro('fazenda-b')).toEqual(livroCom(DE_OUTRA_FAZENDA));
  });
}

function verificarIdempotencia(criar: CriarRepositorio): void {
  it('ENG-090 · gravar de novo o mesmo id não duplica e confirma como gravado', async () => {
    const repositorio = criar();

    expect(await repositorio.gravar('fazenda-a', PRIMEIRO)).toEqual(GRAVADO);
    expect(await repositorio.gravar('fazenda-a', PRIMEIRO)).toEqual(GRAVADO);

    expect(await repositorio.lerLivro('fazenda-a')).toEqual(livroCom(PRIMEIRO));
  });
}

function verificarCorrecaoEAnulacao(criar: CriarRepositorio): void {
  it('D-709 · correção e anulação são gravadas como eventos novos, sem mexer no original', async () => {
    const repositorio = criar();

    await repositorio.gravar('fazenda-a', PRIMEIRO);
    await repositorio.gravar('fazenda-a', CORRECAO_DO_PRIMEIRO);
    await repositorio.gravar('fazenda-a', ANULACAO_DO_PRIMEIRO);

    expect(await repositorio.lerLivro('fazenda-a')).toEqual(
      livroCom(PRIMEIRO, CORRECAO_DO_PRIMEIRO, ANULACAO_DO_PRIMEIRO),
    );
  });
}

export function verificarContratoDoRepositorioDeEventos(criar: CriarRepositorio): void {
  verificarLivroVazio(criar);
  verificarOrdemEFazenda(criar);
  verificarIdempotencia(criar);
  verificarCorrecaoEAnulacao(criar);
}
