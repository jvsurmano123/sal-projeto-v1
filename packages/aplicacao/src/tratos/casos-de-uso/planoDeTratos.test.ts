import { describe, expect, it } from 'vitest';
import {
  VERSAO_REGRA_DO_PLANO_DE_TRATOS,
  versaoVigente,
  type OperacaoInformadaDoTrato,
  type PastoDoPlanoDeTratos,
  type PlanoDeTratosInformado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { diaDeTeste, fusoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { REVISAO_DE_DOCUMENTO_NOVO } from '../../documento-versionado/portas.ts';
import { CONSULTOR_RESPONSAVEL, CONSULTOR_SECUNDARIO, FAZENDA_EXEMPLO, VAQUEIRO } from '../../testes/fazendaExemplo.ts';
import { criarRepositorioDeDocumentosDoAnoEmMemoria } from '../../testes/lotacaoEmMemoria.ts';
import {
  criarLeitorDoCadastroDoPlanoDeTratosEmMemoria,
  type CadastroDoPlanoDeTratosEmMemoria,
} from '../../testes/planosEmMemoria.ts';
import { criarPublicarTratos } from './publicarTratos.ts';
import { criarSalvarRascunhoDosTratos } from './salvarRascunhoDosTratos.ts';

const ANO = 2027;
const FAZENDA = FAZENDA_EXEMPLO.id;
const AROEIRA = 'pasto-aroeira';
const CALCARIO = 'insumo-calcario';

function cadastroDosTratos(pastos: ReadonlyArray<PastoDoPlanoDeTratos>): CadastroDoPlanoDeTratosEmMemoria {
  return { insumos: { [FAZENDA]: [CALCARIO] }, pastos: { [FAZENDA]: pastos } };
}

const CADASTRO = cadastroDosTratos([{ id: AROEIRA, areaOficialHa: 40 }]);

const CALAGEM: OperacaoInformadaDoTrato = {
  id: 'operacao-calagem',
  nome: 'Calagem das águas',
  insumoId: CALCARIO,
  doseKgHa: 2000,
  mes: 9,
  pastos: [{ pastoId: AROEIRA, areaHa: 40 }],
};

function montar(cadastro: CadastroDoPlanoDeTratosEmMemoria = CADASTRO) {
  const planosDeTratos = criarRepositorioDeDocumentosDoAnoEmMemoria<PlanoDeTratosInformado>();
  const dependencias = {
    planosDeTratos,
    cadastro: criarLeitorDoCadastroDoPlanoDeTratosEmMemoria(cadastro),
    relogio: { agora: () => instanteDeTeste('2027-01-10T12:00:00-04:00') },
  };
  return {
    planosDeTratos,
    salvar: criarSalvarRascunhoDosTratos(dependencias),
    publicar: criarPublicarTratos(dependencias),
  };
}

function salvarComando(
  operacoes: ReadonlyArray<OperacaoInformadaDoTrato>,
  opcoes: { readonly usuario?: UsuarioParaAutorizar; readonly revisao?: number } = {},
) {
  return {
    usuario: opcoes.usuario ?? CONSULTOR_RESPONSAVEL,
    fazendaId: FAZENDA,
    ano: ANO,
    revisao: opcoes.revisao ?? REVISAO_DE_DOCUMENTO_NOVO,
    plano: { operacoes },
  };
}

function publicarComando(usuario: UsuarioParaAutorizar = CONSULTOR_RESPONSAVEL) {
  return { usuario, fazendaId: FAZENDA, ano: ANO, fusoDaFazenda: fusoDeTeste('America/Cuiaba') };
}

describe('D-327 · D-724 · salvarRascunhoDosTratos: a entrada inteira substitui o rascunho', () => {
  it('o consultor secundário também salva e a revisão sobe', async () => {
    const { salvar, planosDeTratos } = montar();

    const salvo = await salvar(salvarComando([CALAGEM], { usuario: CONSULTOR_SECUNDARIO }));

    expect(salvo.ok && salvo.valor.revisao).toBe(1);
    expect((await planosDeTratos.buscar(FAZENDA, ANO))?.rascunho?.conteudo).toEqual({ operacoes: [CALAGEM] });
  });

  it('revisão desatualizada é conflito', async () => {
    const { salvar } = montar();
    await salvar(salvarComando([CALAGEM]));

    expect(await salvar(salvarComando([], { revisao: 0 }))).toEqual({
      ok: false,
      erro: { codigo: 'rascunho_desatualizado', revisaoEsperada: 0 },
    });
  });

  it('D-058 · quem não planeja pela matriz é recusado', async () => {
    const { salvar } = montar();

    expect(await salvar(salvarComando([CALAGEM], { usuario: VAQUEIRO }))).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'editar_tratos', fazendaId: FAZENDA },
    });
  });

  it('área acima da oficial é recusada pelo domínio e nada é guardado', async () => {
    const { salvar, planosDeTratos } = montar();

    const salvo = await salvar(salvarComando([{ ...CALAGEM, pastos: [{ pastoId: AROEIRA, areaHa: 41 }] }]));

    expect(salvo.ok ? undefined : salvo.erro.codigo).toBe('area_acima_da_oficial');
    expect(planosDeTratos.guardados).toEqual([]);
  });

  it('sem conexão para ler o cadastro devolve a falha de conexão', async () => {
    const { salvar } = montar({ ...CADASTRO, semConexao: true });

    expect(await salvar(salvarComando([CALAGEM]))).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});

describe('D-327 · D-722 · D-724 · publicarTratos', () => {
  it('publica a v1 no dia da fazenda com a versão da regra e sem padrão Máxima', async () => {
    const { salvar, publicar, planosDeTratos } = montar();
    await salvar(salvarComando([CALAGEM]));

    const publicado = await publicar(publicarComando());

    expect(publicado.ok && publicado.valor.revisao).toBe(2);
    const guardado = await planosDeTratos.buscar(FAZENDA, ANO);
    expect(guardado?.rascunho).toBeNull();
    expect(guardado === undefined ? undefined : versaoVigente(guardado)).toEqual({
      numero: 1,
      conteudo: { operacoes: [CALAGEM] },
      vigenteDesde: diaDeTeste('2027-01-10'),
      versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DO_PLANO_DE_TRATOS },
    });
  });

  it('D-339 · só o consultor responsável publica', async () => {
    const { salvar, publicar } = montar();
    await salvar(salvarComando([CALAGEM]));

    expect(await publicar(publicarComando(CONSULTOR_SECUNDARIO))).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'publicar_tratos', fazendaId: FAZENDA },
    });
  });

  it('sem rascunho não há o que publicar', async () => {
    const { publicar } = montar();

    expect(await publicar(publicarComando())).toEqual({ ok: false, erro: { codigo: 'sem_rascunho' } });
  });

  it('pasto que perdeu área depois do rascunho é recusado na publicação', async () => {
    const pastos: Record<string, ReadonlyArray<PastoDoPlanoDeTratos>> = {
      [FAZENDA]: [{ id: AROEIRA, areaOficialHa: 40 }],
    };
    const { salvar, publicar } = montar({ ...CADASTRO, pastos });
    await salvar(salvarComando([CALAGEM]));
    pastos[FAZENDA] = [{ id: AROEIRA, areaOficialHa: 35 }];

    expect(await publicar(publicarComando())).toEqual({
      ok: false,
      erro: {
        codigo: 'conteudo_invalido',
        motivo: {
          codigo: 'area_acima_da_oficial',
          campo: 'operacoes.0.pastos.0.areaHa',
          informado: 40,
          areaOficialHa: 35,
        },
      },
    });
  });
});
