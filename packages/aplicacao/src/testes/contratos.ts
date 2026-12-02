import { expect, it } from 'vitest';
import { criarDocumentoVersionado, editarRascunho } from '@central/dominio';
import type { RepositorioDeDocumentos, RepositorioDeDocumentosDoAno } from '../documento-versionado/portas.ts';

type Conteudo = { readonly texto: string };

export function verificarContratoDeRepositorioDeDocumentos(criar: () => RepositorioDeDocumentos<Conteudo>): void {
  it('fazenda sem documento devolve undefined', async () => {
    expect(await criar().buscar('fazenda-sem-documento')).toBeUndefined();
  });

  it('guardar e buscar devolvem o mesmo documento, separado por fazenda', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'rascunho da fazenda A' });

    await repositorio.guardar('fazenda-a', documento);

    expect(await repositorio.buscar('fazenda-a')).toEqual(documento);
    expect(await repositorio.buscar('fazenda-b')).toBeUndefined();
  });

  it('guardar de novo troca o documento da fazenda', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'primeiro' });
    const editado = editarRascunho(documento, { texto: 'segundo' });

    await repositorio.guardar('fazenda-a', documento);
    await repositorio.guardar('fazenda-a', editado);

    expect(await repositorio.buscar('fazenda-a')).toEqual(editado);
  });
}

export function verificarContratoDeRepositorioDeDocumentosDoAno(
  criar: () => RepositorioDeDocumentosDoAno<Conteudo>,
): void {
  it('fazenda sem documento no ano devolve undefined', async () => {
    expect(await criar().buscar('fazenda-sem-documento', 2026)).toBeUndefined();
  });

  it('guardar e buscar devolvem o mesmo documento, separado por fazenda e por ano', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'planejamento de 2026 da fazenda A' });

    await repositorio.guardar('fazenda-a', 2026, documento);

    expect(await repositorio.buscar('fazenda-a', 2026)).toEqual(documento);
    expect(await repositorio.buscar('fazenda-a', 2027)).toBeUndefined();
    expect(await repositorio.buscar('fazenda-b', 2026)).toBeUndefined();
  });

  it('guardar de novo troca o documento da fazenda no ano', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'primeiro' });
    const editado = editarRascunho(documento, { texto: 'segundo' });

    await repositorio.guardar('fazenda-a', 2026, documento);
    await repositorio.guardar('fazenda-a', 2026, editado);

    expect(await repositorio.buscar('fazenda-a', 2026)).toEqual(editado);
  });
}
