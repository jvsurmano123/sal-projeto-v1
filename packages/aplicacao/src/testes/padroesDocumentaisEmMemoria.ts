import { conferirAntesDePublicar } from '../padroes/conferenciaAntesDePublicar.ts';
import {
  criarFuso,
  ErroInterno,
  falha,
  sucesso,
  type DocumentoDoPadraoDocumental,
  type TipoDePadraoDocumental,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { Relogio } from '../compartilhado/portas.ts';
import {
  criarPublicarPadraoDocumental,
  criarSalvarRascunhoDoPadrao,
  type RepositorioDosPadroesDocumentais,
} from '../padroes/casos-de-uso/padroesDocumentais.ts';
import type { EnvioDoPadrao, PadroesDocumentaisNaCentral } from '../padroes/padroesDocumentaisNaCentral.ts';

export type OpcoesDosPadroesDocumentaisEmMemoria = {
  readonly autor: UsuarioParaAutorizar;
  readonly relogio: Relogio;
  readonly iniciais?: Partial<Readonly<Record<TipoDePadraoDocumental, DocumentoDoPadraoDocumental>>>;
};

export type PadroesDocumentaisEmMemoria = PadroesDocumentaisNaCentral & {
  readonly documento: (tipo: TipoDePadraoDocumental) => DocumentoDoPadraoDocumental | undefined;
};

const FUSO_DA_MAXIMA = 'America/Cuiaba';

function fusoDaMaxima() {
  const fuso = criarFuso(FUSO_DA_MAXIMA);
  if (!fuso.ok) throw new ErroInterno(`fuso inválido: ${FUSO_DA_MAXIMA}`);
  return fuso.valor;
}

function respostaDoEnvio(
  feito: { readonly ok: true } | { readonly ok: false; readonly erro: { readonly codigo: string } },
): Awaited<EnvioDoPadrao> {
  if (feito.ok) return sucesso(null);
  const { codigo } = feito.erro;
  if (codigo === 'acao_fora_do_papel_na_equipe') return falha({ codigo: 'sem_permissao' });
  if (codigo === 'sem_conexao' || codigo === 'falha_no_servidor') return falha({ codigo });
  return falha({ codigo: 'recusado', motivo: codigo });
}

export function criarPadroesDocumentaisEmMemoria(
  opcoes: OpcoesDosPadroesDocumentaisEmMemoria,
): PadroesDocumentaisEmMemoria {
  const guardados = new Map<TipoDePadraoDocumental, DocumentoDoPadraoDocumental>();
  for (const [chave, documento] of Object.entries(opcoes.iniciais ?? {})) {
    guardados.set(tipoConhecido(chave, documento), documento);
  }
  const padroes: RepositorioDosPadroesDocumentais = {
    ler: (tipo) => Promise.resolve(sucesso(guardados.get(tipo) ?? null)),
    salvar: (tipo, documento) => {
      guardados.set(tipo, documento);
      return Promise.resolve(sucesso(documento));
    },
  };
  const salvar = criarSalvarRascunhoDoPadrao({ padroes });
  const publicar = criarPublicarPadraoDocumental({
    padroes,
    relogio: opcoes.relogio,
    conferir: conferirAntesDePublicar,
  });
  return {
    lerPadraoDocumental: padroes.ler,
    salvarRascunhoDoPadrao: async (conteudo) => respostaDoEnvio(await salvar({ usuario: opcoes.autor, conteudo })),
    publicarPadraoDocumental: async (tipo) =>
      respostaDoEnvio(await publicar({ usuario: opcoes.autor, tipo, fuso: fusoDaMaxima() })),
    documento: (tipo) => guardados.get(tipo),
  };
}

function tipoConhecido(chave: string, documento: DocumentoDoPadraoDocumental): TipoDePadraoDocumental {
  const tipo = documento.versoes.at(-1)?.conteudo.tipo ?? documento.rascunho?.conteudo.tipo;
  if (tipo === undefined || tipo !== chave) throw new ErroInterno(`documento inicial fora do tipo ${chave}`);
  return tipo;
}
