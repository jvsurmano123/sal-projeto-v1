import type { CanalDaGestao } from '@central/aplicacao';
import { falha, sucesso, type ComandoDaImplantacao } from '@central/dominio';
import { configure, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { MENSAGEM_DA_FAZENDA_ABERTA } from '../componentes/EtapasDoDonoEDaAbertura.tsx';
import type { ConsultorReal } from '../portas.ts';
import type { ImplantacaoDaFazenda } from '../tipos.ts';

configure({ asyncUtilTimeout: 5_000 });

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000f1';

const COMPLETA: ImplantacaoDaFazenda = {
  origem: 'banco',
  fazendaId: FAZENDA,
  fazenda: 'Fazenda Acre',
  fuso: 'America/Rio_Branco',
  retiros: [{ id: 'r1', nome: 'Sede' }],
  pastos: [{ id: 'p1', nome: 'Seringal', retiro: 'r1', areaHa: 80, capacidadeUa: null }],
  lotes: [
    {
      id: 'l1',
      nome: 'Recria 1',
      pasto: 'p1',
      composicao: [{ id: 'c1', categoria: 'k1', cabecas: 100, era: '2025-03', eraEstimada: false, raca: 'n1' }],
    },
  ],
  categorias: [
    { id: 'k1', nome: 'Garrote' },
    { id: 'k2', nome: 'Novilha' },
  ],
  racas: [{ id: 'n1', nome: 'Nelore' }],
  cochos: [],
  insumos: [
    { id: 'i1', nome: 'Núcleo recria', saldoInicial: null },
    { id: 'i2', nome: 'Milho', saldoInicial: 800 },
  ],
  convidados: [],
  donos: [{ nome: 'Dono da Fazenda', situacao: 'convidado' }],
  abertura: null,
  faltas: [],
  minimo: [
    { id: 'retiro', rotulo: 'Fazenda e pelo menos 1 retiro', feito: 'sim' },
    { id: 'dono', rotulo: 'Dono convidado', feito: 'sim' },
  ],
};

const ABERTA: ImplantacaoDaFazenda = {
  ...COMPLETA,
  abertura: { abertaEm: '2026-12-10T15:00:00.000Z', abertaPor: 'consultora' },
};

function naoUsado() {
  return Promise.resolve(falha({ codigo: 'falha_no_servidor' as const }));
}

type Espioes = {
  readonly abrirFazenda: Array<Parameters<ConsultorReal['comandos']['abrirFazenda']>[0]>;
  readonly gravarSaldoInicial: Array<Parameters<ConsultorReal['comandos']['gravarSaldoInicial']>[0]>;
  readonly enviarImplantacao: Array<Parameters<ConsultorReal['comandos']['enviarImplantacao']>[0]>;
  readonly convidarPorEmail: Array<Parameters<ConsultorReal['comandos']['conviteDeAdmin']['convidarPorEmail']>[0]>;
  readonly criarSemEmail: Array<Parameters<ConsultorReal['comandos']['conviteDeAdmin']['criarSemEmail']>[0]>;
};

function consultorReal(leituras: ReadonlyArray<ImplantacaoDaFazenda>, espioes: Espioes): ConsultorReal {
  let lidas = 0;
  return {
    leitores: {
      lerDespesas: naoUsado,
      lerBusca: naoUsado,
      lerNotificacoes: naoUsado,
      lerCadastroDeClientes: naoUsado,
      lerImplantacao: () => {
        const leitura = leituras[Math.min(lidas, leituras.length - 1)] ?? COMPLETA;
        lidas += 1;
        return Promise.resolve(sucesso(leitura));
      },
      lerPerfil: naoUsado,
      lerTrilha: naoUsado,
      lerPrevisaoDeNucleo: naoUsado,
    },
    comandos: {
      enviarDespesa: naoUsado,
      enviarClienteNovo: naoUsado,
      enviarImplantacao: (pedido) => {
        espioes.enviarImplantacao.push(pedido);
        return Promise.resolve(sucesso(null));
      },
      enviarPasto: naoUsado,
      marcarAvisosComoLidos: naoUsado,
      concluirArtigoDaTrilha: naoUsado,
      abrirFazenda: (pedido) => {
        espioes.abrirFazenda.push(pedido);
        return Promise.resolve(sucesso(null));
      },
      gravarSaldoInicial: (pedido) => {
        espioes.gravarSaldoInicial.push(pedido);
        return Promise.resolve(sucesso(null));
      },
      enviarAnexoDaDespesa: naoUsado,
      enviarMesDasDespesas: naoUsado,
      gerarRelatorioDeReembolso: naoUsado,
      conviteDeAdmin: {
        convidarPorEmail: (pedido) => {
          espioes.convidarPorEmail.push(pedido);
          return Promise.resolve(sucesso(null));
        },
        criarSemEmail: (pedido) => {
          espioes.criarSemEmail.push(pedido);
          return Promise.resolve(sucesso({ nomeDeUsuario: 'joaquim.socio', codigo: '482913' }));
        },
      },
    },
  };
}

function espioes(): Espioes {
  return { abrirFazenda: [], gravarSaldoInicial: [], enviarImplantacao: [], convidarPorEmail: [], criarSemEmail: [] };
}

async function abrir(
  leituras: ReadonlyArray<ImplantacaoDaFazenda>,
  espiao: Espioes = espioes(),
  canalDaGestao: Partial<CanalDaGestao> = {},
) {
  abrirComoPapel('consultor', `/implantacao/${FAZENDA}`, {
    flags: CENTRAL_COMPLETA,
    consultor: consultorReal(leituras, espiao),
    canalDaGestao,
  });
  await waitFor(() => {
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
  return espiao;
}

async function irParaEtapa(etapa: number) {
  for (let passo = 0; passo < etapa; passo += 1) {
    fireEvent.click(await screen.findByRole('button', { name: 'Avançar' }));
  }
}

describe('E9 · T-121 · implantação completa e "Abrir fazenda"', () => {
  it('D-965 · D-992 · com tudo preenchido e o dono convidado, "Abrir fazenda" fica ativo, grava e mostra a mensagem', async () => {
    const espiao = await abrir([COMPLETA, ABERTA]);
    await irParaEtapa(7);
    const botao = await screen.findByRole('button', { name: 'Abrir fazenda' });
    expect(botao.hasAttribute('disabled')).toBe(false);
    fireEvent.click(botao);
    expect(await screen.findByText(MENSAGEM_DA_FAZENDA_ABERTA)).toBeTruthy();
    expect(screen.getByText('Fazenda aberta em 10/12/2026.')).toBeTruthy();
    expect(espiao.abrirFazenda.map(({ fazendaId }) => fazendaId)).toEqual([FAZENDA]);
  });

  it('D-965 · sem o dono convidado o botão fica bloqueado e diz o que falta', async () => {
    await abrir([{ ...COMPLETA, donos: [], faltas: ['dono'] }]);
    await irParaEtapa(7);
    const botao = await screen.findByRole('button', { name: 'Convide o dono' });
    expect(botao.hasAttribute('disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Abrir fazenda' })).toBeNull();
  });

  it('T-283 · um KML importado no assistente cria o pasto com o polígono e a área calculada', async () => {
    const pastos: Array<Parameters<NonNullable<CanalDaGestao['enviarPasto']>>[0]> = [];
    const geometrias: Array<Parameters<NonNullable<CanalDaGestao['guardarGeometria']>>[0]> = [];
    const enviarPasto: CanalDaGestao['enviarPasto'] = (pedido) => {
      pastos.push(pedido);
      return Promise.resolve(sucesso(null));
    };
    const guardarGeometria: CanalDaGestao['guardarGeometria'] = (pedido) => {
      geometrias.push(pedido);
      return Promise.resolve(sucesso(null));
    };
    await abrir([{ ...COMPLETA, pastos: [] }], espioes(), { enviarPasto, guardarGeometria });
    await irParaEtapa(2);
    const kml = `<?xml version="1.0"?><kml><Document><Placemark><name>Pasto do Rio</name><Polygon><outerBoundaryIs><LinearRing><coordinates>-67.9,-10.0,0 -67.8,-10.0,0 -67.8,-9.9,0 -67.9,-10.0,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>`;
    const arquivo = new File([kml], 'fazenda.kml', { type: 'application/vnd.google-earth.kml+xml' });
    fireEvent.change(screen.getByLabelText('Arquivo KML, KMZ ou GeoJSON'), { target: { files: [arquivo] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar tudo (1)' }));
    await waitFor(() => {
      expect(geometrias).toHaveLength(1);
    });
    expect(pastos[0]?.comando).toMatchObject({
      fazendaId: FAZENDA,
      nome: 'Pasto do Rio',
      retiroId: 'r1',
      valeACalculada: true,
    });
    expect(geometrias[0]?.comando).toMatchObject({ fazendaId: FAZENDA, geometria: { type: 'Polygon' } });
  });

  it('D-312 · o lote salvo no assistente leva composição, era e raça', async () => {
    const espiao = await abrir([{ ...COMPLETA, lotes: [] }]);
    await irParaEtapa(3);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar mais uma linha' }));
    fireEvent.change(screen.getByLabelText('Nome do lote'), { target: { value: 'Recria 2' } });
    fireEvent.change(screen.getByLabelText('Pasto de Recria 2'), { target: { value: 'p1' } });
    fireEvent.change(screen.getByLabelText('Cabeças de Recria 2, linha 1'), { target: { value: '80' } });
    fireEvent.change(screen.getByLabelText('Era (mês de nascimento) de Recria 2, linha 1'), {
      target: { value: '2025-04' },
    });
    fireEvent.change(screen.getByLabelText('Raça de Recria 2, linha 1'), { target: { value: 'n1' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Era estimada' }));
    fireEvent.click(screen.getByRole('button', { name: 'Somar outra categoria a Recria 2' }));
    fireEvent.change(screen.getByLabelText('Categoria de Recria 2, linha 2'), { target: { value: 'k2' } });
    fireEvent.change(screen.getByLabelText('Cabeças de Recria 2, linha 2'), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar todos os lotes (1)' }));
    await waitFor(() => {
      expect(espiao.enviarImplantacao).toHaveLength(1);
    });
    const comando: ComandoDaImplantacao | undefined = espiao.enviarImplantacao[0]?.comando;
    expect(comando).toMatchObject({
      tipo: 'criar_lote',
      lote: {
        nome: 'Recria 2',
        pastoId: 'p1',
        categoriaId: 'k1',
        cabecas: 100,
        composicao: [
          { categoriaId: 'k1', cabecas: 80, era: '2025-04-01', eraEstimada: false, racaId: 'n1' },
          { categoriaId: 'k2', cabecas: 20, era: null, eraEstimada: true, racaId: null },
        ],
      },
    });
  });

  it('D-1003 · a etapa Usuários convida o dono por e-mail como admin', async () => {
    const espiao = await abrir([{ ...COMPLETA, donos: [], faltas: ['dono'] }]);
    await irParaEtapa(6);
    fireEvent.change(screen.getByLabelText('Nome do dono'), { target: { value: 'Seu Joaquim' } });
    fireEvent.change(screen.getByLabelText('E-mail do dono'), { target: { value: 'joaquim@fazenda.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Convidar o dono' }));
    await waitFor(() => {
      expect(espiao.convidarPorEmail).toHaveLength(1);
    });
    expect(espiao.convidarPorEmail[0]).toMatchObject({
      fazendaId: FAZENDA,
      nome: 'Seu Joaquim',
      email: 'joaquim@fazenda.test',
    });
  });

  it('D-313 · D-1032 · antes de abrir, o consultor grava o saldo contado de cada insumo uma vez', async () => {
    const espiao = await abrir([COMPLETA]);
    await irParaEtapa(5);
    expect(screen.getByText('800')).toBeTruthy();
    expect(screen.queryByLabelText('Saldo contado de Milho (kg)')).toBeNull();
    fireEvent.change(screen.getByLabelText('Saldo contado de Núcleo recria (kg)'), { target: { value: '1.250,5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gravar saldo inicial' }));
    await waitFor(() => {
      expect(espiao.gravarSaldoInicial).toHaveLength(1);
    });
    expect(espiao.gravarSaldoInicial[0]).toMatchObject({ fazendaId: FAZENDA, insumoId: 'i1', quilos: 1250.5 });
  });

  it('D-1032 · depois de abrir, a etapa Estoque não grava mais saldo inicial', async () => {
    await abrir([ABERTA]);
    await irParaEtapa(5);
    expect(screen.queryByRole('button', { name: 'Gravar saldo inicial' })).toBeNull();
    expect(screen.getByText(/daqui em diante o saldo é contado pelo dono ou pelo gerente/)).toBeTruthy();
  });

  it('B4 · D-1003 · com a fazenda já aberta, o consultor ainda cria outro admin sem e-mail e vê o código uma vez', async () => {
    const espiao = await abrir([ABERTA]);
    await irParaEtapa(6);
    fireEvent.change(screen.getByLabelText('Nome do dono sem e-mail'), { target: { value: 'Joaquim Sócio' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar o dono sem e-mail' }));
    expect(await screen.findByText(/482913/)).toBeTruthy();
    expect(espiao.criarSemEmail).toEqual([{ fazendaId: FAZENDA, nome: 'Joaquim Sócio' }]);
    expect(screen.getByText('Entregue o código ao dono agora: ele aparece só esta vez.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Criar o dono sem e-mail' }).hasAttribute('disabled')).toBe(true);
  });

  it('D-963 · nenhuma etapa promete funcionar sem sinal nem guardar no aparelho', async () => {
    await abrir([COMPLETA]);
    for (let etapa = 0; etapa < 8; etapa += 1) {
      expect(screen.queryByText(/sem sinal/i)).toBeNull();
      expect(screen.queryByText(/guardado no aparelho/i)).toBeNull();
      if (etapa < 7) fireEvent.click(await screen.findByRole('button', { name: 'Avançar' }));
    }
  });
});
