import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import {
  criarRepositorioDasForrageirasEmMemoria,
  criarRepositorioDeAjustesDaFazendaEmMemoria,
  criarRepositorioDoPadraoDeManejoEmMemoria,
} from '@central/aplicacao/testes/padroesEmMemoria.ts';
import type { EditarForrageiras, EditarPadrao } from '@central/contratos';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { criarManipulador, type DefinicaoDaFuncao } from '../manipulador.ts';
import { ligarCasosDeUsoDosPadroesMaxima, type ServidorDosPadroesMaxima } from '../padroesMaxima.ts';
import { criarDependenciasEmMemoria, TOKEN_VALIDO } from './dependenciasEmMemoria.ts';

export type PerfilDeTeste = Omit<UsuarioParaAutorizar, 'id'>;

export const FAZENDA_DA_CARTEIRA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
export const FAZENDA_DE_OUTRA_CARTEIRA = '0190f3a2-7c4e-7a10-9b1d-0000000000fb';
export const AGORA = '2027-01-10T12:00:00-04:00';
export const FUSO_DA_MAXIMA = 'America/Cuiaba';

export const DIRETORIA_TECNICA: PerfilDeTeste = { vinculos: [], equipeMaxima: ['diretoria_tecnica'] };
export const DIRETORIA: PerfilDeTeste = { vinculos: [], equipeMaxima: ['diretoria'] };
export const GESTOR: PerfilDeTeste = { vinculos: [], equipeMaxima: ['gestor'] };
export const CONSULTOR_DA_FAZENDA: PerfilDeTeste = {
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA_DA_CARTEIRA }],
  equipeMaxima: ['consultor'],
};
export const GERENTE_DA_FAZENDA: PerfilDeTeste = {
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'gerente', retiros: [] }],
  equipeMaxima: [],
};

export const PADRAO_DO_NUCLEO: EditarPadrao['padrao'] = {
  parametros: {
    ofertaDeForragemNasAguas: 0.05,
    ofertaDeForragemNaSeca: 0.05,
    consumoDoPesoVivo: 0.025,
    faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
    mesDeInicioDasAguas: 11,
    materiaSecaDaSilagem: 0.33,
    toneladasDeSilagemPorHectare: 40,
  },
  tamanhoMaximoDeLote: { bezerros: 240, garrotes: 120, engorda: 80, bezerras: 360, novilhas_vacas: 180 },
  curvasDeGanho: [
    {
      grupo: 'RP',
      curva: {
        ganhoAnualPorCabeca: 6,
        pesoDeSaidaEmQuilos: 525,
        distribuicaoMensal: [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15],
      },
    },
  ],
};

export const TABELA_DO_NUCLEO: EditarForrageiras['tabela'] = {
  forrageiras: [
    {
      codigo: 'braquiarao',
      nome: 'Braquiarão',
      sigla: 'Bra',
      parametros: {
        producaoPotencial: 11_000,
        diferimento: 6_500,
        densidadeEmKgMsPorCm: 90,
        diasDeSafra: 150,
        alturas: { entradaEmCm: 45, saidaEmCm: 25 },
      },
    },
    {
      codigo: 'angola',
      nome: 'Angola',
      sigla: 'Ang',
      parametros: {
        producaoPotencial: 9_000,
        diferimento: 3_000,
        densidadeEmKgMsPorCm: 70,
        diasDeSafra: 150,
        alturas: 'sem_altura',
      },
    },
  ],
};

export function montarServidorDosPadroesEmMemoria(perfilInicial: PerfilDeTeste) {
  const padroes = criarRepositorioDoPadraoDeManejoEmMemoria();
  const ajustes = criarRepositorioDeAjustesDaFazendaEmMemoria();
  const forrageiras = criarRepositorioDasForrageirasEmMemoria();
  const relogio = criarRelogioEmMemoria(instanteDeTeste(AGORA));
  const autores: string[] = [];
  let perfil = perfilInicial;
  const servidor: ServidorDosPadroesMaxima = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    casosDeUsoDoAutor: (autorId) => {
      autores.push(autorId);
      return ligarCasosDeUsoDosPadroesMaxima({ padroes, ajustes, forrageiras, relogio });
    },
  };
  const trocarPerfil = (novo: PerfilDeTeste) => {
    perfil = novo;
  };
  return { padroes, ajustes, forrageiras, autores, servidor, trocarPerfil };
}

export async function chamarFuncao<Entrada, Saida>(
  definicao: DefinicaoDaFuncao<Entrada, Saida>,
  corpo: unknown,
  token: string = TOKEN_VALIDO,
) {
  const dependencias = criarDependenciasEmMemoria();
  const requisicao = new Request(`http://local/${definicao.nome}`, {
    method: 'POST',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(corpo),
  });
  const resposta = await criarManipulador(definicao, dependencias)(requisicao);
  const json: unknown = await resposta.json();
  return { status: resposta.status, corpo: json, linhas: dependencias.linhas };
}
