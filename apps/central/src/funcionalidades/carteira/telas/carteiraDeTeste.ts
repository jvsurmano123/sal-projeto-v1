import type { SaudeDaFazenda } from '@central/aplicacao';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
} from '../../../app/cenarioDeTeste';

export const FAZENDA_EM_RISCO = {
  fazendaId: 'fazenda-rio-manso',
  nome: 'Fazenda Rio Manso',
  municipio: 'Nova Xavantina',
  uf: 'MT',
  clienteId: 'cliente-rio-manso',
  clienteNome: 'Pecuária Rio Manso',
};

export const FAZENDA_PASTO_ALTO = {
  fazendaId: 'fazenda-pasto-alto',
  nome: 'Fazenda Pasto Alto',
  municipio: 'Água Boa',
  uf: 'MT',
  clienteId: 'cliente-pasto-alto',
  clienteNome: 'Pecuária Pasto Alto',
};

export const SEM_AREA = {
  nutricao: 'sem_base',
  pastagem: 'sem_base',
  sanidade: 'sem_base',
  rebanho: 'sem_base',
  rotina: 'sem_base',
} as const;

export const SAUDE_EM_RISCO: SaudeDaFazenda = {
  fazendaId: 'fazenda-rio-manso',
  clienteId: 'cliente-rio-manso',
  situacao: 'calculada',
  nota: 41,
  faixa: 'vermelho',
  areas: { nutricao: 'vermelho', pastagem: 'amarelo', sanidade: 'verde', rebanho: 'amarelo', rotina: 'vermelho' },
};

export const SAUDE_NA_META: SaudeDaFazenda = {
  fazendaId: 'fazenda-exemplo',
  clienteId: 'cliente-exemplo',
  situacao: 'calculada',
  nota: 84,
  faixa: 'verde',
  areas: { nutricao: 'verde', pastagem: 'verde', sanidade: 'verde', rebanho: 'verde', rotina: 'verde' },
};

const SAUDE_EM_ATENCAO: SaudeDaFazenda = {
  fazendaId: 'fazenda-pasto-alto',
  clienteId: 'cliente-pasto-alto',
  situacao: 'calculada',
  nota: 62,
  faixa: 'amarelo',
  areas: SEM_AREA,
};

export function abrirCarteira(cenario: Parameters<typeof abrirCentral>[0] = {}) {
  return abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho: '/carteira',
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
    ...cenario,
  });
}

export function comDoisClientes() {
  return {
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO, FAZENDA_EM_RISCO] },
    resumoDaCarteira: {
      saudes: [SAUDE_NA_META, SAUDE_EM_RISCO],
      contratos: [{ clienteId: 'cliente-rio-manso', fim: '2027-01-31' }],
      ultimasVisitas: [
        { fazendaId: 'fazenda-rio-manso', dia: '2026-11-20' },
        { fazendaId: 'fazenda-exemplo', dia: '2026-11-28' },
      ],
      alertas: [{ fazendaId: 'fazenda-rio-manso' }, { fazendaId: 'fazenda-rio-manso' }],
    },
  };
}

export function comTresClientes() {
  const doisClientes = comDoisClientes();
  return {
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO, FAZENDA_EM_RISCO, FAZENDA_PASTO_ALTO] },
    resumoDaCarteira: {
      ...doisClientes.resumoDaCarteira,
      saudes: [SAUDE_NA_META, SAUDE_EM_RISCO, SAUDE_EM_ATENCAO],
      contratos: [
        { clienteId: 'cliente-rio-manso', fim: '2027-01-31' },
        { clienteId: 'cliente-pasto-alto', fim: '2027-03-15' },
      ],
      ultimasVisitas: [
        ...doisClientes.resumoDaCarteira.ultimasVisitas,
        { fazendaId: 'fazenda-pasto-alto', dia: '2026-10-05' },
      ],
    },
  };
}
