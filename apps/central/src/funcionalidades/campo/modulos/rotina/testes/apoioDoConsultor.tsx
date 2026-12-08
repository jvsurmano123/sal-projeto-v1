import { ligarCampoNoAparelho, type PerfilDoCampo } from '@central/aplicacao';
import {
  AGORA_NO_CAMPO,
  criarCofreDeFotosEmMemoria,
  criarCofreDoCampoEmMemoria,
  criarRelogioEmMemoria,
  criarServidorDeFotosEmMemoria,
} from '@central/aplicacao/testes';
import { falha, sucesso } from '@central/dominio';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ProvedorDoCampo } from '../../../dados/ProvedorDoCampo.tsx';
import { rotasDoCampo } from '../../../rotas.tsx';
import { I } from './apoio.ts';

function servidorDoPerfilDeTeste(perfil: PerfilDoCampo) {
  return {
    lerPerfil: () => Promise.resolve(sucesso(perfil)),
    sair: () => Promise.resolve(),
    registrarAparelho: () => Promise.resolve(sucesso(null)),
  };
}

export async function abrirComoConsultor(rota: string) {
  const pacote = pacoteDoCampoDeTeste({ versoes: {} });
  const cofre = criarCofreDoCampoEmMemoria();
  await cofre.guardarPacote(pacote);
  const perfil: PerfilDoCampo = {
    usuarioId: I.usuario,
    email: 'consultor@maxima.test',
    usuario: {
      id: I.usuario,
      vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
      equipeMaxima: [],
    },
    fazendas: [{ id: I.fazenda, nome: 'Fazenda de teste' }],
    guardadoEm: '2026-12-03T10:00:00.000Z',
  };
  let proximo = 0;
  const fotos = criarCofreDeFotosEmMemoria();
  const campo = ligarCampoNoAparelho({
    cofre,
    cofreFotos: fotos.cofre,
    servidorDeFotos: criarServidorDeFotosEmMemoria().servidor,
    servidor: {
      lerPacote: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
      registrar: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
      decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
      fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    },
    guarda: {
      lerUltimo: () => Promise.resolve(perfil),
      guardar: () => Promise.resolve(),
      esquecer: () => Promise.resolve(),
    },
    perfil: servidorDoPerfilDeTeste(perfil),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: {
      gerar: () => {
        proximo += 1;
        return `01900000-0000-7000-9000-${String(proximo).padStart(12, '0')}`;
      },
    },
    voz: {
      comecar: () => Promise.resolve(true),
      parar: (_, duracaoEmSegundos) =>
        Promise.resolve({ id: 'audio-1', duracaoEmSegundos, gravadoEm: '2026-12-03T12:00:00.000Z' }),
      transcreverPendentes: () => Promise.resolve([]),
      transcrever: () => Promise.resolve({ transcricao: 'Texto de exemplo', campos: {}, exemplo: true }),
    },
    guias: { lerGuias: () => Promise.resolve([]) },
    conexao: { estaOnline: () => false, estaEmWifi: () => false, observar: () => () => undefined },
  });
  const roteador = createMemoryRouter(rotasDoCampo(), { initialEntries: [`/campo/${I.fazenda}/${rota}`] });
  render(
    <ProvedorDoCampo campo={campo}>
      <RouterProvider router={roteador} />
    </ProvedorDoCampo>,
  );
  return { cofre, fotos };
}
