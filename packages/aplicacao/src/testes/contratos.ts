import { expect, it } from 'vitest';
import { criarDocumentoVersionado, editarRascunho } from '@central/dominio';
import {
  REVISAO_DE_DOCUMENTO_NOVO,
  type RepositorioDeDocumentos,
  type RepositorioDeDocumentosDoAno,
} from '../documento-versionado/portas.ts';

type Conteudo = { readonly texto: string };

const ANO = 2026;
const ANO_SEGUINTE = ANO + 1;

function verificarRevisaoDesatualizada(criar: () => RepositorioDeDocumentos<Conteudo>): void {
  it('D-724 · guardar sobre revisão desatualizada é recusado e o documento não muda', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'primeiro' });
    await repositorio.guardar('fazenda-a', { documento, revisaoEsperada: 0 });

    const segundo = await repositorio.guardar('fazenda-a', {
      documento: editarRascunho(documento, { texto: 'sobre a revisão velha' }),
      revisaoEsperada: 0,
    });

    expect(segundo).toEqual({ ok: false, erro: { codigo: 'rascunho_desatualizado', revisaoEsperada: 0 } });
    expect(await repositorio.buscar('fazenda-a')).toEqual({ ...documento, revisao: 1 });
  });
}

function verificarRevisaoDesatualizadaNoAno(criar: () => RepositorioDeDocumentosDoAno<Conteudo>): void {
  it('D-724 · guardar no ano sobre revisão desatualizada é recusado e o documento não muda', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'primeiro' });
    await repositorio.guardar('fazenda-a', ANO, { documento, revisaoEsperada: 0 });

    const segundo = await repositorio.guardar('fazenda-a', ANO, { documento, revisaoEsperada: 0 });

    expect(segundo).toEqual({ ok: false, erro: { codigo: 'rascunho_desatualizado', revisaoEsperada: 0 } });
    expect(await repositorio.buscar('fazenda-a', ANO)).toEqual({ ...documento, revisao: 1 });
  });
}

export function verificarContratoDeRepositorioDeDocumentos(criar: () => RepositorioDeDocumentos<Conteudo>): void {
  it('fazenda sem documento devolve undefined', async () => {
    expect(await criar().buscar('fazenda-sem-documento')).toBeUndefined();
  });

  it('guardar e buscar devolvem o mesmo documento com a revisão nova, separado por fazenda', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'rascunho da fazenda A' });

    const guardado = await repositorio.guardar('fazenda-a', { documento, revisaoEsperada: REVISAO_DE_DOCUMENTO_NOVO });

    expect(guardado).toEqual({ ok: true, valor: { ...documento, revisao: 1 } });
    expect(await repositorio.buscar('fazenda-a')).toEqual({ ...documento, revisao: 1 });
    expect(await repositorio.buscar('fazenda-b')).toBeUndefined();
  });

  it('guardar de novo na revisão lida troca o documento da fazenda', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'primeiro' });
    const editado = editarRascunho(documento, { texto: 'segundo' });

    await repositorio.guardar('fazenda-a', { documento, revisaoEsperada: 0 });
    await repositorio.guardar('fazenda-a', { documento: editado, revisaoEsperada: 1 });

    expect(await repositorio.buscar('fazenda-a')).toEqual({ ...editado, revisao: 2 });
  });
  verificarRevisaoDesatualizada(criar);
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

    await repositorio.guardar('fazenda-a', ANO, { documento, revisaoEsperada: REVISAO_DE_DOCUMENTO_NOVO });

    expect(await repositorio.buscar('fazenda-a', ANO)).toEqual({ ...documento, revisao: 1 });
    expect(await repositorio.buscar('fazenda-a', ANO_SEGUINTE)).toBeUndefined();
    expect(await repositorio.buscar('fazenda-b', ANO)).toBeUndefined();
  });

  it('guardar de novo na revisão lida troca o documento da fazenda no ano', async () => {
    const repositorio = criar();
    const documento = criarDocumentoVersionado({ texto: 'primeiro' });
    const editado = editarRascunho(documento, { texto: 'segundo' });

    await repositorio.guardar('fazenda-a', ANO, { documento, revisaoEsperada: 0 });
    await repositorio.guardar('fazenda-a', ANO, { documento: editado, revisaoEsperada: 1 });

    expect(await repositorio.buscar('fazenda-a', ANO)).toEqual({ ...editado, revisao: 2 });
  });
  verificarRevisaoDesatualizadaNoAno(criar);
}
