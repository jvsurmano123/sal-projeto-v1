import { expect, it } from 'vitest';
import { criarDocumentoVersionado, editarRascunho } from '@central/dominio';
import type { RepositorioDeDocumentos, RepositorioDeDocumentosDoAno } from '../documento-versionado/portas.ts';

type Conteudo = { readonly texto: string };

const ANO = 2026;
const ANO_SEGUINTE = ANO + 1;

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
    expect(await criar().buscar('fazenda-sem-documento', ANO)).toBeUndefined();
  });

  it('guardar e buscar devolvem o mesmo documento, separado por fazenda e por ano', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'planejamento do ano da fazenda A' });

    await repositorio.guardar('fazenda-a', ANO, documento);

    expect(await repositorio.buscar('fazenda-a', ANO)).toEqual(documento);
    expect(await repositorio.buscar('fazenda-a', ANO_SEGUINTE)).toBeUndefined();
    expect(await repositorio.buscar('fazenda-b', ANO)).toBeUndefined();
  });

  it('guardar de novo troca o documento da fazenda no ano', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'primeiro' });
    const editado = editarRascunho(documento, { texto: 'segundo' });

    await repositorio.guardar('fazenda-a', ANO, documento);
    await repositorio.guardar('fazenda-a', ANO, editado);

    expect(await repositorio.buscar('fazenda-a', ANO)).toEqual(editado);
  });
}
