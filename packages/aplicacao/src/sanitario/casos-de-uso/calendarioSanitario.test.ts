import { describe, expect, it } from 'vitest';
import {
  VERSAO_REGRA_DO_CALENDARIO_SANITARIO,
  versaoVigente,
  type ItemInformadoDoCalendarioSanitario,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { diaDeTeste, fusoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { REVISAO_DE_DOCUMENTO_NOVO } from '../../documento-versionado/portas.ts';
import { CONSULTOR_RESPONSAVEL, CONSULTOR_SECUNDARIO, FAZENDA_EXEMPLO, VAQUEIRO } from '../../testes/fazendaExemplo.ts';
import { criarRepositorioDeDocumentosDoAnoEmMemoria } from '../../testes/lotacaoEmMemoria.ts';
import {
  criarLeitorDoCadastroDoCalendarioEmMemoria,
  type CadastroDoCalendarioEmMemoria,
} from '../../testes/planosEmMemoria.ts';
import type { CalendarioSanitarioInformado } from '@central/dominio';
import { criarPublicarCalendarioSanitario } from './publicarCalendarioSanitario.ts';
import { criarSalvarRascunhoDoCalendarioSanitario } from './salvarRascunhoDoCalendarioSanitario.ts';

const ANO = 2027;
const FAZENDA = FAZENDA_EXEMPLO.id;
const VACA = 'categoria-vaca';
const AFTOSA = 'vacina-aftosa';
const CADASTRO: CadastroDoCalendarioEmMemoria = {
  categorias: { numero: 3, ids: [VACA] },
  produtosSanitarios: { [FAZENDA]: [AFTOSA] },
};

const AFTOSA_EM_MAIO: ItemInformadoDoCalendarioSanitario = {
  categoriaId: VACA,
  mes: 5,
  produtoId: AFTOSA,
  dose: 2,
  unidadeDose: 'ml',
  obrigatorio: true,
};

function montar(cadastro: CadastroDoCalendarioEmMemoria = CADASTRO) {
  const calendarios = criarRepositorioDeDocumentosDoAnoEmMemoria<CalendarioSanitarioInformado>();
  const dependencias = {
    calendarios,
    cadastro: criarLeitorDoCadastroDoCalendarioEmMemoria(cadastro),
    relogio: { agora: () => instanteDeTeste('2027-01-10T12:00:00-04:00') },
  };
  return {
    calendarios,
    salvar: criarSalvarRascunhoDoCalendarioSanitario(dependencias),
    publicar: criarPublicarCalendarioSanitario(dependencias),
  };
}

function salvarComando(
  itens: ReadonlyArray<ItemInformadoDoCalendarioSanitario>,
  opcoes: { readonly usuario?: UsuarioParaAutorizar; readonly revisao?: number } = {},
) {
  return {
    usuario: opcoes.usuario ?? CONSULTOR_RESPONSAVEL,
    fazendaId: FAZENDA,
    ano: ANO,
    revisao: opcoes.revisao ?? REVISAO_DE_DOCUMENTO_NOVO,
    calendario: { itens },
  };
}

function publicarComando(usuario: UsuarioParaAutorizar = CONSULTOR_RESPONSAVEL) {
  return { usuario, fazendaId: FAZENDA, ano: ANO, fusoDaFazenda: fusoDeTeste('America/Cuiaba') };
}

describe('D-353 · D-724 · salvarRascunhoDoCalendarioSanitario: a entrada inteira substitui o rascunho', () => {
  it('o consultor responsável e o secundário salvam; a revisão sobe a cada gravação', async () => {
    const { salvar, calendarios } = montar();

    const primeiro = await salvar(salvarComando([AFTOSA_EM_MAIO]));
    const segundo = await salvar(salvarComando([], { usuario: CONSULTOR_SECUNDARIO, revisao: 1 }));

    expect(primeiro.ok && primeiro.valor.revisao).toBe(1);
    expect(segundo.ok && segundo.valor.revisao).toBe(2);
    expect((await calendarios.buscar(FAZENDA, ANO))?.rascunho?.conteudo).toEqual({ itens: [] });
  });

  it('revisão desatualizada é conflito e o rascunho não muda', async () => {
    const { salvar, calendarios } = montar();
    await salvar(salvarComando([AFTOSA_EM_MAIO]));

    expect(await salvar(salvarComando([], { revisao: 0 }))).toEqual({
      ok: false,
      erro: { codigo: 'rascunho_desatualizado', revisaoEsperada: 0 },
    });
    expect((await calendarios.buscar(FAZENDA, ANO))?.rascunho?.conteudo.itens).toEqual([AFTOSA_EM_MAIO]);
  });

  it('D-058 · quem não planeja pela matriz é recusado', async () => {
    const { salvar } = montar();

    expect(await salvar(salvarComando([AFTOSA_EM_MAIO], { usuario: VAQUEIRO }))).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'editar_calendario_sanitario', fazendaId: FAZENDA },
    });
  });

  it('produto fora da fazenda é recusado pelo domínio e nada é guardado', async () => {
    const { salvar, calendarios } = montar();

    const salvo = await salvar(salvarComando([{ ...AFTOSA_EM_MAIO, produtoId: 'adubo' }]));

    expect(salvo.ok ? undefined : salvo.erro.codigo).toBe('produto_sanitario_fora_da_fazenda');
    expect(calendarios.guardados).toEqual([]);
  });

  it('sem conexão para ler o cadastro devolve a falha de conexão', async () => {
    const { salvar } = montar({ ...CADASTRO, semConexao: true });

    expect(await salvar(salvarComando([AFTOSA_EM_MAIO]))).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});

describe('D-353 · D-722 · D-724 · publicarCalendarioSanitario', () => {
  it('publica a v1 no dia da fazenda com a versão das categorias e da regra, e fecha o rascunho', async () => {
    const { salvar, publicar, calendarios } = montar();
    await salvar(salvarComando([AFTOSA_EM_MAIO]));

    const publicado = await publicar(publicarComando());

    expect(publicado.ok && publicado.valor.revisao).toBe(2);
    const guardado = await calendarios.buscar(FAZENDA, ANO);
    expect(guardado?.rascunho).toBeNull();
    expect(guardado === undefined ? undefined : versaoVigente(guardado)).toEqual({
      numero: 1,
      conteudo: { itens: [AFTOSA_EM_MAIO] },
      vigenteDesde: diaDeTeste('2027-01-10'),
      versoesUsadas: { padroes: [{ tipo: 'categorias', numero: 3 }], regra: VERSAO_REGRA_DO_CALENDARIO_SANITARIO },
    });
  });

  it('D-339 · só o consultor responsável publica', async () => {
    const { salvar, publicar } = montar();
    await salvar(salvarComando([AFTOSA_EM_MAIO]));

    expect(await publicar(publicarComando(CONSULTOR_SECUNDARIO))).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'publicar_calendario_sanitario', fazendaId: FAZENDA },
    });
  });

  it('sem rascunho não há o que publicar', async () => {
    const { publicar } = montar();

    expect(await publicar(publicarComando())).toEqual({ ok: false, erro: { codigo: 'sem_rascunho' } });
  });

  it('produto inativado depois do rascunho é recusado na publicação', async () => {
    const produtos: Record<string, ReadonlyArray<string>> = { [FAZENDA]: [AFTOSA] };
    const { salvar, publicar } = montar({ ...CADASTRO, produtosSanitarios: produtos });
    await salvar(salvarComando([AFTOSA_EM_MAIO]));
    produtos[FAZENDA] = [];

    expect(await publicar(publicarComando())).toEqual({
      ok: false,
      erro: {
        codigo: 'conteudo_invalido',
        motivo: { codigo: 'produto_sanitario_fora_da_fazenda', campo: 'itens.0.produtoId', produtoId: AFTOSA },
      },
    });
  });
});
