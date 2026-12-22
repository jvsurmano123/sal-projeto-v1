import type { CampoNoAparelho, CasosDeUsoDoCampo, EstadoDoRegistro, ItemDaFila } from '@central/aplicacao';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { ProvedorDaFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { ProvedorDoCampo } from '../dados/ProvedorDoCampo.tsx';
import type { EstadoDoEnvio } from '../dados/useSincronizacao.ts';
import { TelaMenuDoCampo } from '../telas/TelaMenuDoCampo.tsx';
import { TelaProntoParaOCampo } from '../telas/TelaProntoParaOCampo.tsx';
import { criarCampoDeTeste, IDS_DO_CAMPO as I, perfilDeTeste } from './renderizarNoCampo.tsx';

const DE_HOJE = `${HOJE_NO_CAMPO}T12:50:00.000Z`;

export type CenarioDaProntidao = {
  readonly baixadoEm?: string;
  readonly retiros?: ReadonlyArray<string>;
  readonly conexao?: 'com_internet' | 'sem_internet';
  readonly registro?: EstadoDoRegistro | null | 'lendo';
  readonly situacoes?: ReadonlyArray<ItemDaFila['situacao']>;
  readonly envio?: EstadoDoEnvio;
  readonly sincronizar?: () => Promise<void>;
};

function itemDaFila(situacao: ItemDaFila['situacao'], ordem: number): ItemDaFila {
  return {
    situacao,
    autorId: I.usuario,
    autorNome: null,
    fazendaId: I.fazenda,
    ordem,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode',
    erro: null,
    enviadoEm: null,
    lancamento: {
      id: `lancamento-${String(ordem)}`,
      fazendaId: I.fazenda,
      diaFato: HOJE_NO_CAMPO,
      registradoEm: DE_HOJE,
      payloadVersao: 3,
      regraVersao: '1',
      versoesConhecidas: {},
      tipo: 'acao_comentada',
      payload: { acaoId: 'a', texto: 't' },
    },
  };
}

function campoDoCenario({ baixadoEm = DE_HOJE, situacoes = [] }: CenarioDaProntidao): CampoNoAparelho {
  return {
    foto: pacoteDoCampoDeTeste({}),
    fila: situacoes.map(itemDaFila),
    naoRefletidos: [],
    hoje: HOJE_NO_CAMPO,
    baixadoEm,
  };
}

function casosDoCenario({ registro = 'registrado' }: CenarioDaProntidao): CasosDeUsoDoCampo {
  return {
    ...criarCampoDeTeste({}).campo,
    lerRegistroDoAparelho: () =>
      registro === 'lendo' ? new Promise<never>(() => undefined) : Promise.resolve(registro),
    observarRegistroDoAparelho: () => () => undefined,
  };
}

function prepararArvore(inicial: CenarioDaProntidao, tela: ReactNode) {
  const casos = casosDoCenario(inicial);
  const perfil = perfilDeTeste('capataz', inicial.retiros ?? [I.retiroNorte]);
  return (cenario: CenarioDaProntidao) => (
    <ProvedorDoCampo campo={casos}>
      <MemoryRouter>
        <ProvedorDaFazendaNoCampo
          perfil={perfil}
          fazendaId={I.fazenda}
          campo={campoDoCenario(cenario)}
          online={cenario.conexao !== 'sem_internet'}
          semSinalDesde={null}
          envio={cenario.envio ?? { tipo: 'parado', ultimoEnvioEm: null }}
          sincronizar={cenario.sincronizar ?? (() => Promise.resolve())}
        >
          {tela}
        </ProvedorDaFazendaNoCampo>
      </MemoryRouter>
    </ProvedorDoCampo>
  );
}

function renderizar(cenario: CenarioDaProntidao, tela: ReactNode) {
  const arvore = prepararArvore(cenario, tela);
  const resultado = render(arvore(cenario));
  return {
    ...resultado,
    mudar: (novo: CenarioDaProntidao) => {
      resultado.rerender(arvore({ ...cenario, ...novo }));
    },
  };
}

export function renderizarPronto(cenario: CenarioDaProntidao = {}) {
  return renderizar(cenario, <TelaProntoParaOCampo />);
}

export function renderizarMenu(cenario: CenarioDaProntidao = {}) {
  return renderizar(cenario, <TelaMenuDoCampo />);
}
