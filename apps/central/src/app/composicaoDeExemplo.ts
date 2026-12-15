import type { LeitorDaCarteira, LeitorDePapeisNaEquipeMaxima } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ConteudoPublicadoDeTabela, PadroesDeTabelaNaCentral } from '../funcionalidades/padroes-maxima/portas.ts';
import type { ConsultorReal } from './composicaoDoConsultor.ts';
import { criarLeitorDoUsuarioPelaCarteira } from '../plataforma/memoria/leitorDoUsuarioPelaCarteira.ts';
import { criarPadroesDaFazendaExemplo } from '../plataforma/memoria/padroesDaFazendaExemplo.ts';
import { comandosDoConsultorDeExemplo, exemplosDaCentral } from '../plataforma/memoria/exemplos/index.ts';

export { paginaDoClienteDeExemplo } from '../plataforma/exemplo';
export { exemplosDaCentral } from '../plataforma/memoria/exemplos/index.ts';
export { criarLeitorDaAjudaDosPadroes } from '../plataforma/memoria/ajudaDosPadroes.ts';
export { criarSociosDoClienteEmMemoria } from '../plataforma/memoria/sociosDoClienteEmMemoria.ts';

const RESUMO_DE_EXEMPLO = {
  categorias: { versao: 8, publicadaEm: '2026-11-20' },
  racas: { versao: 6, publicadaEm: '2026-11-20' },
  causas: { versao: 4, publicadaEm: '2026-11-20' },
  metas: { versao: 3, publicadaEm: '2026-11-20' },
  trilha: { versao: 2, publicadaEm: '2026-11-20' },
  insumos: { versao: 1, publicadaEm: '2026-11-20' },
  km: null,
  modelosSanitarios: { versao: 1, publicadaEm: '2026-12-01' },
  alertas: { versao: 3, publicadaEm: '2026-12-15' },
  saude: { versao: 2, publicadaEm: '2026-12-10' },
  roteiro: { versao: 1, publicadaEm: '2026-12-01' },
} as const;

function categoriasDeExemplo(): ConteudoPublicadoDeTabela {
  return {
    tipo: 'categorias',
    ...RESUMO_DE_EXEMPLO.categorias,
    categorias: [
      {
        id: 'categoria-vaca',
        codigo: 'vaca',
        nome: 'Vaca',
        sexo: 'femea',
        uaReferencia: 1,
        classeTamanhoLote: 'novilhas_vacas',
        tecnica: false,
      },
      {
        id: 'categoria-boi',
        codigo: 'boi',
        nome: 'Boi',
        sexo: 'macho',
        uaReferencia: 1.2,
        classeTamanhoLote: 'engorda',
        tecnica: false,
      },
    ],
  };
}

function racasDeExemplo(): ConteudoPublicadoDeTabela {
  return {
    tipo: 'racas',
    ...RESUMO_DE_EXEMPLO.racas,
    racas: [
      { id: 'raca-nelore', codigo: 'nelore', nome: 'Nelore' },
      { id: 'raca-angus', codigo: 'angus', nome: 'Angus' },
    ],
  };
}

function causasDeExemplo(): ConteudoPublicadoDeTabela {
  return {
    tipo: 'causas_morte',
    ...RESUMO_DE_EXEMPLO.causas,
    causasMorte: [
      { id: 'causa-aftosa', codigo: 'aftosa', nome: 'Febre aftosa', grupo: 'doenca', exigeDescricao: false },
      { id: 'causa-queda', codigo: 'queda', nome: 'Queda em barranco', grupo: 'acidente', exigeDescricao: true },
    ],
  };
}

function insumosDeExemplo(): ConteudoPublicadoDeTabela {
  return {
    tipo: 'insumos',
    ...RESUMO_DE_EXEMPLO.insumos,
    insumos: [
      {
        id: 'insumo-mineral',
        codigo: 'nucleo_mineral_120p',
        nome: 'Núcleo mineral 120 P',
        tipo: 'nucleo',
        prazoEntregaDias: 15,
      },
      {
        id: 'insumo-proteico',
        codigo: 'nucleo_proteico_seca',
        nome: 'Núcleo proteico da seca',
        tipo: 'nucleo',
        prazoEntregaDias: 15,
      },
    ],
  };
}

function conteudoDeExemplo(tipo: ConteudoPublicadoDeTabela['tipo']): ConteudoPublicadoDeTabela {
  switch (tipo) {
    case 'categorias':
      return categoriasDeExemplo();
    case 'racas':
      return racasDeExemplo();
    case 'insumos':
      return insumosDeExemplo();
    case 'causas_morte':
      return causasDeExemplo();
  }
}

export const padroesDeTabelaDeExemplo: PadroesDeTabelaNaCentral = {
  lerResumo: () => Promise.resolve(sucesso(RESUMO_DE_EXEMPLO)),
  lerConteudo: (tipo) =>
    tipo === 'km_padrao'
      ? Promise.resolve(falha({ codigo: 'indisponivel' }))
      : Promise.resolve(sucesso(conteudoDeExemplo(tipo))),
  publicar: (pedido) =>
    Promise.resolve(
      sucesso(pedido.tipo === 'categorias' ? 9 : pedido.tipo === 'racas' ? 7 : pedido.tipo === 'insumos' ? 2 : 5),
    ),
};

export const consultorDeExemplo: ConsultorReal = {
  leitores: exemplosDaCentral.consultor,
  comandos: comandosDoConsultorDeExemplo,
};

export type PadroesEmMemoria = ReturnType<typeof criarPadroesDaFazendaExemplo>;

export function criarPadroesEmMemoria(): PadroesEmMemoria {
  return criarPadroesDaFazendaExemplo();
}

export function ligarPadroesEmMemoria(
  papeis: LeitorDePapeisNaEquipeMaxima,
  carteira: LeitorDaCarteira,
  padroes: PadroesEmMemoria = criarPadroesEmMemoria(),
) {
  return { usuarios: criarLeitorDoUsuarioPelaCarteira({ papeis, carteira }), ...padroes };
}
export { ESTRUTURA_DE_EXEMPLO } from '../plataforma/exemplo/cadastro/estrutura.ts';
export { PASTOS_DE_EXEMPLO } from '../plataforma/exemplo/pastagem/pastos.ts';
