import { falha, sucesso, type PacoteDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { criarCofreDoCampoEmMemoria } from '../../testes/cofreDoCampoEmMemoria.ts';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import { AGORA_NO_CAMPO } from '../../testes/lancamentosEmMemoria.ts';
import { criarLerCampo } from './lerCampo.ts';
import type { ServidorDoCampo } from './portas.ts';
import { criarSincronizarCampo } from './sincronizarCampo.ts';

const CONSULTOR = {
  roteiro: { tipo: 'roteiro_visita', tiposDeResposta: [], secoes: [] },
  agenda: [],
  acoes: [],
  pessoas: [],
} as const;
const DA_MAXIMA: PacoteDoCampo = { ...pacoteDoCampoDeTeste({ versoes: {} }), consultor: CONSULTOR };
const DA_FAZENDA = pacoteDoCampoDeTeste({ versoes: {} });

function montar() {
  const cofre = criarCofreDoCampoEmMemoria();
  const relogio = criarRelogioEmMemoria(AGORA_NO_CAMPO);
  const semUso = () => Promise.resolve(falha({ codigo: 'sem_conexao' as const }));
  const baixar = (pacote: PacoteDoCampo, lerPreparo?: ServidorDoCampo['lerPreparo']) => {
    const servidor: ServidorDoCampo = {
      lerPacote: () => Promise.resolve(sucesso(pacote)),
      ...(lerPreparo === undefined ? {} : { lerPreparo }),
      lerSituacoes: () => Promise.resolve(sucesso([])),
      registrar: () => Promise.resolve(sucesso([])),
      decidir: semUso,
      fichaDaBatida: semUso,
    };
    return criarSincronizarCampo({ cofre, servidor, relogio })({ fazendaId: I.fazenda });
  };
  const ler = () => criarLerCampo({ cofre, relogio })(I.fazenda);
  return { baixar, ler };
}

const PREPARO = { geradoEm: '2026-12-02T21:40:00Z' };
const comPreparo = () => Promise.resolve(PREPARO);

describe('SAA-267 · placar 9 · o preparo entra no pacote guardado', () => {
  it('guarda junto com o pacote', async () => {
    const { baixar, ler } = montar();
    expect((await baixar(DA_MAXIMA, comPreparo)).ok).toBe(true);
    expect(await ler()).toMatchObject({ preparo: PREPARO, baixadoEm: DA_MAXIMA.geradoEm });
  });

  it.each<[string, ServidorDoCampo['lerPreparo']]>([
    ['falha', () => Promise.reject(new Error('sem rede'))],
    ['vem vazio', () => Promise.resolve(null)],
    ['não existe no servidor', undefined],
  ])('quando o preparo %s, o resto baixa e o preparo anterior fica', async (_, lerPreparo) => {
    const { baixar, ler } = montar();
    await baixar(DA_MAXIMA, comPreparo);
    const depois = { ...DA_MAXIMA, geradoEm: '2026-12-03T13:00:00.000Z' };
    expect((await baixar(depois, lerPreparo)).ok).toBe(true);
    expect(await ler()).toMatchObject({ preparo: PREPARO, baixadoEm: depois.geradoEm });
  });

  it('sem preparo nenhum o campo abre', async () => {
    const { baixar, ler } = montar();
    expect((await baixar(DA_MAXIMA)).ok).toBe(true);
    expect((await ler())?.preparo).toBeUndefined();
  });

  it('não fica no aparelho quando quem baixa é da fazenda', async () => {
    const { baixar, ler } = montar();
    await baixar(DA_MAXIMA, comPreparo);
    await baixar(DA_FAZENDA, comPreparo);
    expect((await ler())?.preparo).toBeUndefined();
  });
});
