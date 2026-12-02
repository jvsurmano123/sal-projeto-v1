import { expect, it } from 'vitest';
import { criarDocumentoVersionado, editarRascunho } from '@central/dominio';
import type { RepositorioDeDocumentos } from '../documento-versionado/portas';

type Conteudo = { readonly texto: string };

export function verificarContratoDeRepositorioDeDocumentos(
  criar: () => RepositorioDeDocumentos<Conteudo>,
): void {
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
