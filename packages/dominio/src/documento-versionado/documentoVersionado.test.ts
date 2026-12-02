import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { diaDeTeste } from '../testes/index.ts';
import {
  criarDocumentoVersionado,
  editarRascunho,
  publicarRascunho,
  versaoVigente,
  versaoVigenteNoDia,
  type DocumentoVersionado,
  type ErroDePublicacao,
  type PublicacaoDoDocumento,
  type VersoesUsadas,
} from './documentoVersionado.ts';

type Plano = { readonly texto: string };

type ErroDoPlano = { readonly codigo: 'texto_vazio' };

const VERSOES_USADAS: VersoesUsadas = {
  padroes: [
    { tipo: 'forrageiras', numero: 4 },
    { tipo: 'parametros_manejo', numero: 2 },
  ],
  regra: 1,
};

function validarPlano(plano: Plano): Resultado<Plano, ErroDoPlano> {
  return plano.texto === '' ? falha({ codigo: 'texto_vazio' }) : sucesso(plano);
}

function publicacao(
  dia: string,
  versoesUsadas: VersoesUsadas = VERSOES_USADAS,
): PublicacaoDoDocumento<Plano, ErroDoPlano> {
  return { dia: diaDeTeste(dia), versoesUsadas, validar: validarPlano };
}

function publicado(
  documento: DocumentoVersionado<Plano>,
  pedido: PublicacaoDoDocumento<Plano, ErroDoPlano>,
): DocumentoVersionado<Plano> {
  const resultado = publicarRascunho(documento, pedido);
  if (!resultado.ok) {
    throw new ErroInterno(`publicação falhou: ${resultado.erro.codigo}`);
  }
  return resultado.valor;
}

function erroAoPublicar(
  documento: DocumentoVersionado<Plano>,
  pedido: PublicacaoDoDocumento<Plano, ErroDoPlano>,
): ErroDePublicacao<ErroDoPlano> {
  const resultado = publicarRascunho(documento, pedido);
  if (resultado.ok) {
    throw new ErroInterno('a publicação deveria ter sido recusada');
  }
  return resultado.erro;
}

function documentoComV1(): DocumentoVersionado<Plano> {
  return publicado(criarDocumentoVersionado({ texto: 'plano v1' }), publicacao('2027-01-10'));
}

function documentoComV2(): DocumentoVersionado<Plano> {
  return publicado(editarRascunho(documentoComV1(), { texto: 'plano v2' }), publicacao('2027-03-05'));
}

describe('D-724 · D-170 · documento nasce em rascunho', () => {
  it('cria o documento com o rascunho sem versão base e sem versão publicada', () => {
    const documento = criarDocumentoVersionado({ texto: 'primeiro plano' });

    expect(documento.rascunho).toEqual({ conteudo: { texto: 'primeiro plano' }, baseadoNa: null });
    expect(documento.versoes).toEqual([]);
    expect(versaoVigente(documento)).toBeUndefined();
  });
});

describe('D-724 · D-303 · publicar cria a versão N + 1 vigente desde o dia da publicação', () => {
  it('publica o primeiro rascunho como v1, vigente desde o dia da fazenda recebido de quem chama', () => {
    const documento = documentoComV1();

    expect(versaoVigente(documento)).toEqual({
      numero: 1,
      conteudo: { texto: 'plano v1' },
      vigenteDesde: diaDeTeste('2027-01-10'),
      versoesUsadas: VERSOES_USADAS,
    });
    expect(documento.rascunho).toBeNull();
  });

  it('publica o rascunho seguinte como v2, com a vigência do novo dia', () => {
    const vigente = versaoVigente(documentoComV2());

    expect(vigente?.numero).toBe(2);
    expect(vigente?.conteudo).toEqual({ texto: 'plano v2' });
    expect(vigente?.vigenteDesde).toBe(diaDeTeste('2027-03-05'));
  });

  it('aceita publicar duas versões no mesmo dia, e a de número maior passa a valer', () => {
    const documento = publicado(editarRascunho(documentoComV1(), { texto: 'correção' }), publicacao('2027-01-10'));

    expect(versaoVigente(documento)?.numero).toBe(2);
    expect(versaoVigenteNoDia(documento, diaDeTeste('2027-01-10'))?.numero).toBe(2);
  });

  it('recusa a vigência anterior à da versão vigente (vigência não volta no tempo)', () => {
    const erro = erroAoPublicar(editarRascunho(documentoComV1(), { texto: 'plano v2' }), publicacao('2027-01-09'));

    expect(erro).toEqual({
      codigo: 'vigencia_antes_da_versao_vigente',
      vigenteDesde: diaDeTeste('2027-01-10'),
      informado: diaDeTeste('2027-01-09'),
    });
  });

  it('recusa publicar sem rascunho aberto', () => {
    expect(erroAoPublicar(documentoComV1(), publicacao('2027-02-01'))).toEqual({ codigo: 'sem_rascunho' });
  });
});

describe('D-724 · publicar recusa quando a validação do conteúdo falha e devolve os motivos', () => {
  it('devolve o motivo da validação do conteúdo e não cria versão', () => {
    const documento = criarDocumentoVersionado({ texto: '' });

    expect(erroAoPublicar(documento, publicacao('2027-01-10'))).toEqual({
      codigo: 'conteudo_invalido',
      motivo: { codigo: 'texto_vazio' },
    });
  });

  it('mantém o rascunho e o histórico quando a publicação é recusada', () => {
    const documento = editarRascunho(documentoComV1(), { texto: '' });

    expect(publicarRascunho(documento, publicacao('2027-02-01')).ok).toBe(false);
    expect(documento.versoes).toHaveLength(1);
    expect(documento.rascunho).toEqual({ conteudo: { texto: '' }, baseadoNa: 1 });
  });
});

describe('D-722 · D-047 · a versão guarda as versões de padrão e a versão da regra de cálculo usadas', () => {
  it('guarda as versões de padrão e da regra informadas na publicação', () => {
    expect(versaoVigente(documentoComV1())?.versoesUsadas).toEqual(VERSOES_USADAS);
  });

  it('aceita publicar sem padrão quando o documento não usa nenhum', () => {
    const documento = publicado(
      criarDocumentoVersionado({ texto: 'plano' }),
      publicacao('2027-01-10', { padroes: [], regra: 1 }),
    );

    expect(versaoVigente(documento)?.versoesUsadas).toEqual({ padroes: [], regra: 1 });
  });

  it('cada versão publicada guarda as versões que usou, mesmo depois de o padrão subir de versão', () => {
    const v1 = documentoComV1();
    const comPadraoNovo: VersoesUsadas = { padroes: [{ tipo: 'forrageiras', numero: 5 }], regra: 2 };
    const documento = publicado(editarRascunho(v1, { texto: 'plano v2' }), publicacao('2027-03-05', comPadraoNovo));

    expect(documento.versoes.map(({ versoesUsadas }) => versoesUsadas)).toEqual([VERSOES_USADAS, comPadraoNovo]);
  });

  it('recusa o mesmo tipo de padrão informado duas vezes', () => {
    const repetido: VersoesUsadas = {
      padroes: [
        { tipo: 'categorias', numero: 1 },
        { tipo: 'categorias', numero: 2 },
      ],
      regra: 1,
    };

    expect(erroAoPublicar(criarDocumentoVersionado({ texto: 'plano' }), publicacao('2027-01-10', repetido))).toEqual({
      codigo: 'padrao_repetido',
      tipo: 'categorias',
    });
  });

  it.each([0, -1, 1.5, Number.NaN])('recusa a versão de padrão %s (inteiro a partir de 1)', (numero) => {
    const invalida: VersoesUsadas = { padroes: [{ tipo: 'forrageiras', numero }], regra: 1 };

    expect(erroAoPublicar(criarDocumentoVersionado({ texto: 'plano' }), publicacao('2027-01-10', invalida))).toEqual({
      codigo: 'versao_de_padrao_invalida',
      tipo: 'forrageiras',
      informado: numero,
    });
  });

  it.each([0, -2, 2.5])('recusa a versão de regra %s (inteiro a partir de 1)', (regra) => {
    const invalida: VersoesUsadas = { padroes: [], regra };

    expect(erroAoPublicar(criarDocumentoVersionado({ texto: 'plano' }), publicacao('2027-01-10', invalida))).toEqual({
      codigo: 'versao_da_regra_invalida',
      informado: regra,
    });
  });
});

describe('D-724 · D-047 · versão publicada é imutável; editar abre um rascunho baseado na vN', () => {
  it('editar depois de publicar abre um rascunho baseado na versão vigente e não muda a versão publicada', () => {
    const documento = documentoComV1();
    const versaoAntes = versaoVigente(documento);

    const editado = editarRascunho(documento, { texto: 'mudança' });

    expect(editado.rascunho).toEqual({ conteudo: { texto: 'mudança' }, baseadoNa: 1 });
    expect(versaoVigente(editado)).toBe(versaoAntes);
    expect(versaoVigente(editado)?.conteudo).toEqual({ texto: 'plano v1' });
  });

  it('editar de novo troca o conteúdo do rascunho e mantém a versão base', () => {
    const documento = editarRascunho(editarRascunho(documentoComV1(), { texto: 'primeira' }), { texto: 'segunda' });

    expect(documento.rascunho).toEqual({ conteudo: { texto: 'segunda' }, baseadoNa: 1 });
  });

  it('editar o rascunho que ainda não foi publicado continua sem versão base', () => {
    const documento = editarRascunho(criarDocumentoVersionado({ texto: 'a' }), { texto: 'b' });

    expect(documento.rascunho).toEqual({ conteudo: { texto: 'b' }, baseadoNa: null });
  });

  it('não altera o documento recebido: editar e publicar devolvem um documento novo', () => {
    const documento = documentoComV1();
    const comRascunho = editarRascunho(documento, { texto: 'plano v2' });

    publicado(comRascunho, publicacao('2027-03-05'));

    expect(documento.rascunho).toBeNull();
    expect(documento.versoes).toHaveLength(1);
    expect(comRascunho.versoes).toHaveLength(1);
    expect(comRascunho.rascunho).toEqual({ conteudo: { texto: 'plano v2' }, baseadoNa: 1 });
  });
});

describe('D-724 · D-303 · uma versão vigente por documento; as anteriores ficam no histórico', () => {
  it('a última versão publicada é a vigente e as anteriores ficam no histórico, sem mudança', () => {
    const documento = documentoComV2();

    expect(versaoVigente(documento)?.numero).toBe(2);
    expect(documento.versoes.map(({ numero }) => numero)).toEqual([1, 2]);
    expect(documento.versoes[0]?.conteudo).toEqual({ texto: 'plano v1' });
  });

  it('os dias passados continuam medidos pela versão que valia na época', () => {
    const documento = documentoComV2();

    expect(versaoVigenteNoDia(documento, diaDeTeste('2027-01-09'))).toBeUndefined();
    expect(versaoVigenteNoDia(documento, diaDeTeste('2027-01-10'))?.numero).toBe(1);
    expect(versaoVigenteNoDia(documento, diaDeTeste('2027-03-04'))?.numero).toBe(1);
    expect(versaoVigenteNoDia(documento, diaDeTeste('2027-03-05'))?.numero).toBe(2);
    expect(versaoVigenteNoDia(documento, diaDeTeste('2027-12-31'))?.numero).toBe(2);
  });
});
