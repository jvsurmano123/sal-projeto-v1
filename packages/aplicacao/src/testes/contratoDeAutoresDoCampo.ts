import type { AutoresDoCampo } from '../campo/index.ts';

export type CenarioDoContratoDeAutores = {
  readonly fazendaId: string;
  readonly aparelhoId: string;
  readonly segredoHash: string;
  readonly ativoComVinculo: string;
  readonly ativoComVinculoInativo: string;
  readonly inativoComVinculo: string;
  readonly inativoSemVinculo: string;
  readonly inexistente: string;
};

export type CasoDoContratoDeAutores = {
  readonly nome: string;
  readonly verificar: () => Promise<void>;
};

type AutorLido = {
  readonly usuario: { readonly vinculos: ReadonlyArray<{ readonly fazendaId: string }> };
  readonly ativo: boolean;
  readonly vinculosInativos: ReadonlyArray<string>;
};

function temVinculoNaFazenda(valor: AutorLido | null, fazendaId: string): boolean {
  return valor !== null && valor.usuario.vinculos.some((vinculo) => vinculo.fazendaId === fazendaId);
}

async function verificarAtivo(criar: () => AutoresDoCampo, cenario: CenarioDoContratoDeAutores): Promise<void> {
  const lido = await criar().lerAutor(cenario.ativoComVinculo);
  if (!lido.ok || lido.valor === null) throw new Error('Contrato de autores: o autor ativo não voltou');
  if (!lido.valor.ativo) throw new Error('Contrato de autores: o autor ativo voltou desativado');
  if (!temVinculoNaFazenda(lido.valor, cenario.fazendaId))
    throw new Error('Contrato de autores: autor ativo sem vínculo');
}

async function verificarVinculoInativo(
  criar: () => AutoresDoCampo,
  cenario: CenarioDoContratoDeAutores,
): Promise<void> {
  const lido = await criar().lerAutor(cenario.ativoComVinculoInativo);
  if (!lido.ok || lido.valor === null) throw new Error('Contrato de autores: o ativo com vínculo inativo não voltou');
  if (!lido.valor.ativo) throw new Error('Contrato de autores: o ativo com vínculo inativo voltou desativado');
  if (temVinculoNaFazenda(lido.valor, cenario.fazendaId)) {
    throw new Error('Contrato de autores: o vínculo inativo deu permissão');
  }
  if (!lido.valor.vinculosInativos.includes(cenario.fazendaId)) {
    throw new Error('Contrato de autores: o vínculo inativo não foi informado');
  }
}

async function verificarInativoComVinculo(
  criar: () => AutoresDoCampo,
  cenario: CenarioDoContratoDeAutores,
): Promise<void> {
  const lido = await criar().lerAutor(cenario.inativoComVinculo);
  if (!lido.ok || lido.valor === null) throw new Error('Contrato de autores: o desativado com vínculo não voltou');
  if (lido.valor.ativo) throw new Error('Contrato de autores: o desativado voltou ativo');
  if (!temVinculoNaFazenda(lido.valor, cenario.fazendaId)) throw new Error('Contrato de autores: o vínculo sumiu');
}

async function verificarSemVinculo(criar: () => AutoresDoCampo, cenario: CenarioDoContratoDeAutores): Promise<void> {
  const lido = await criar().lerAutor(cenario.inativoSemVinculo);
  if (!lido.ok || lido.valor === null) throw new Error('Contrato de autores: o desativado sem vínculo não voltou');
  if (temVinculoNaFazenda(lido.valor, cenario.fazendaId))
    throw new Error('Contrato de autores: de fora ganhou vínculo');
  const inexistente = await criar().lerAutor(cenario.inexistente);
  if (!inexistente.ok || inexistente.valor !== null) throw new Error('Contrato de autores: inexistente voltou');
}

async function verificarPar(criar: () => AutoresDoCampo, cenario: CenarioDoContratoDeAutores): Promise<void> {
  const antes = await criar().lerParDoAparelho({
    aparelhoId: cenario.aparelhoId,
    usuarioId: cenario.ativoComVinculo,
    fazendaId: cenario.fazendaId,
  });
  if (!antes.ok || antes.valor !== null) throw new Error('Contrato de autores: par inexistente voltou');

  const autores = criar();
  const primeiro = await autores.registrarAparelho({
    aparelhoId: cenario.aparelhoId,
    usuarioId: cenario.ativoComVinculo,
    segredoHash: cenario.segredoHash,
  });
  if (!primeiro.ok || primeiro.valor !== 1) throw new Error('Contrato de autores: o par não gravou');

  const lido = await autores.lerParDoAparelho({
    aparelhoId: cenario.aparelhoId,
    usuarioId: cenario.ativoComVinculo,
    fazendaId: cenario.fazendaId,
  });
  conferirPar(lido, cenario);
}

function conferirPar(
  lido:
    | { readonly ok: true; readonly valor: { readonly segredoHash: string; readonly registradoEm: string } | null }
    | { readonly ok: false },
  cenario: CenarioDoContratoDeAutores,
): void {
  if (!lido.ok || lido.valor === null) throw new Error('Contrato de autores: o par não voltou');
  if (lido.valor.segredoHash !== cenario.segredoHash) throw new Error('Contrato de autores: o segredo mudou');
  if (typeof lido.valor.registradoEm !== 'string') throw new Error('Contrato de autores: sem a hora do par');
}

async function verificarParSemDuplicar(
  criar: () => AutoresDoCampo,
  cenario: CenarioDoContratoDeAutores,
): Promise<void> {
  const autores = criar();
  await autores.registrarAparelho({
    aparelhoId: cenario.aparelhoId,
    usuarioId: cenario.ativoComVinculo,
    segredoHash: cenario.segredoHash,
  });
  const segundo = await autores.registrarAparelho({
    aparelhoId: cenario.aparelhoId,
    usuarioId: cenario.ativoComVinculo,
    segredoHash: cenario.segredoHash,
  });
  if (!segundo.ok || segundo.valor !== 0) throw new Error('Contrato de autores: duplicou o par');
  const orfao = await autores.registrarAparelho({
    aparelhoId: `${cenario.aparelhoId}-orfao`,
    usuarioId: cenario.inexistente,
    segredoHash: cenario.segredoHash,
  });
  if (!orfao.ok || orfao.valor !== 0) throw new Error('Contrato de autores: gravou par de quem não existe');
}

function casoVinculoInativo(criar: () => AutoresDoCampo, cenario: CenarioDoContratoDeAutores): CasoDoContratoDeAutores {
  return {
    nome: 'vínculo inativo informa sem permissão (D-1015)',
    verificar: () => verificarVinculoInativo(criar, cenario),
  };
}

export function casosDoContratoDeAutoresDoCampo(
  criar: () => AutoresDoCampo,
  cenario: CenarioDoContratoDeAutores,
): ReadonlyArray<CasoDoContratoDeAutores> {
  return [
    {
      nome: 'autor ativo com vínculo volta ativo e com o vínculo da fazenda',
      verificar: () => verificarAtivo(criar, cenario),
    },
    casoVinculoInativo(criar, cenario),
    {
      nome: 'autor desativado com vínculo continua com o vínculo, como no banco (D-986)',
      verificar: () => verificarInativoComVinculo(criar, cenario),
    },
    {
      nome: 'autor desativado sem vínculo volta sem o vínculo e o inexistente volta null (D-987)',
      verificar: () => verificarSemVinculo(criar, cenario),
    },
    {
      nome: 'par do aparelho grava uma vez e a leitura devolve o mesmo segredo',
      verificar: () => verificarPar(criar, cenario),
    },
    {
      nome: 'registrar o par de novo não duplica e quem não existe não grava',
      verificar: () => verificarParSemDuplicar(criar, cenario),
    },
  ];
}
