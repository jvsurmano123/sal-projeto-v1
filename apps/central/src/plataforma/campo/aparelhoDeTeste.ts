import 'fake-indexeddb/auto';
import {
  criarCorrigirNoCampo,
  criarDescartarDoCampo,
  criarEnviarFotosDoCampo,
  criarGuardarFotoNoCampo,
  criarLancarNoCampo,
  criarLerCampo,
  criarLerFotosDoCampo,
  criarRegistrarLancamentos,
  criarSincronizarCampo,
  criarTrocarFotoNoCampo,
  type FotoPendente,
  type ResultadoDoEnvio,
  type ServidorDoCampo,
} from '@central/aplicacao';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
  criarServidorDeFotosEmMemoria,
} from '@central/aplicacao/testes';
import { falha, paraInstante, sucesso, type FatoDoCampo, type PacoteDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { abrirBancoDoAparelho, type BancoDoAparelho } from './bancoDoAparelho.ts';
import { criarCofreDeFotosDexie } from './cofreDeFotosDexie.ts';
import { criarCofreDoCampoDexie } from './cofreDoCampoDexie.ts';

export const usuario = usuarioDoCampo('capataz');
export const COLEGA = '00000000-0000-4000-8018-000000000077';
export const SEM_LOCAL = { latitude: null, longitude: null, precisaoM: null };
const abertos: BancoDoAparelho[] = [];
let sequencia = 0;

export function distribuicao(sacos = 1, cochoId: string = I.cochoBuriti): FatoDoCampo {
  return {
    tipo: 'distribuicao',
    payload: {
      cochoId,
      loteId: I.loteGarrotes,
      suplementoId: I.mineral,
      sacos,
      instrucaoSacos: 1,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
    },
  };
}

export function criarServidor(inicial: PacoteDoCampo = pacoteDoCampoDeTeste({ versoes: {} })) {
  const lancamentos = criarLancamentosEmMemoria(inicial);
  const registrarVarios = criarRegistrarLancamentos({
    lancamentos,
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  });
  const respostas = new Map<string, Pick<ResultadoDoEnvio, 'situacao' | 'erro'>>();
  let geracao = Date.parse(inicial.geradoEm);
  const pacoteDeAgora = (): PacoteDoCampo => {
    geracao += 1000;
    return { ...lancamentos.pacoteAtual(), geradoEm: new Date(geracao).toISOString() };
  };
  const servidor: ServidorDoCampo = {
    lerPacote: () => Promise.resolve(sucesso(pacoteDeAgora())),
    lerSituacoes: () => Promise.resolve(sucesso([])),
    registrar: async (_, enviados) => {
      const resultados: ResultadoDoEnvio[] = [];
      for (const lancamento of enviados) {
        const forcada = respostas.get(lancamento.id);
        if (forcada !== undefined) {
          resultados.push({ id: lancamento.id, ...forcada });
          continue;
        }
        const [gravado] = await registrarVarios({ usuario, aparelhoId: 'celular', lancamentos: [lancamento] });
        resultados.push(
          gravado?.ok === true
            ? { id: lancamento.id, situacao: gravado.valor.situacao, erro: null }
            : { id: lancamento.id, situacao: 'recusado', erro: { codigo: gravado?.erro.codigo ?? 'x', campo: null } },
        );
      }
      return sucesso(resultados);
    },
    decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
  };
  return { servidor, lancamentos, respostas, pacoteDeAgora };
}

export function montar(rede = criarServidor(), agora = AGORA_NO_CAMPO, pessoa = usuario) {
  sequencia += 1;
  const banco = abrirBancoDoAparelho(`sem-internet-${String(sequencia)}`);
  abertos.push(banco);
  const cofre = criarCofreDoCampoDexie(banco);
  const cofreFotos = criarCofreDeFotosDexie(banco);
  const fotos = criarServidorDeFotosEmMemoria();
  const relogio = criarRelogioEmMemoria(agora);
  const ids = criarGeradorDeIdEmMemoria(`01900000-0000-7000-${String(9000 + sequencia)}`);
  const fazenda = { fazendaId: I.fazenda };
  const lancar = criarLancarNoCampo({ cofre, relogio, ids });
  const guardar = criarGuardarFotoNoCampo({ cofre: cofreFotos, relogio, ids });
  const dosFotos = { cofreFotos, cofreCampo: cofre };
  let horaDasFotos = agora;
  const enviarFotosDoCampo = criarEnviarFotosDoCampo({
    ...dosFotos,
    servidor: fotos.servidor,
    relogio: { agora: () => horaDasFotos },
    ids,
  });
  return {
    banco,
    cofre,
    cofreFotos,
    fotos,
    rede,
    lancar: async (fato = distribuicao()) => {
      const lancado = await lancar({ usuario: pessoa, ...fazenda, diaFato: HOJE_NO_CAMPO, fato });
      if (!lancado.ok) throw new Error(lancado.erro.codigo);
      return lancado.valor.id;
    },
    tentarLancar: (fato = distribuicao()) => lancar({ usuario: pessoa, ...fazenda, diaFato: HOJE_NO_CAMPO, fato }),
    fotografar: async (eventoId: string) => {
      const foto = await guardar({ ...fazenda, eventoId, jpegBase64: '/9j/4AAQ', ...SEM_LOCAL });
      if (!foto.ok) throw new Error('sem foto');
      return foto.valor;
    },
    sincronizar: (servidor = rede.servidor) => criarSincronizarCampo({ cofre, servidor, relogio })(fazenda),
    corrigir: (id: string, fato: FatoDoCampo) =>
      criarCorrigirNoCampo({ cofre, relogio, ids })({ usuario: pessoa, ...fazenda, id, fato }),
    descartar: (id: string) => criarDescartarDoCampo({ cofre })({ ...fazenda, id, autorId: usuario.id }),
    enviarFotos: (usuarioId: string = usuario.id) => enviarFotosDoCampo({ ...fazenda, usuarioId }),
    passarMinutos: (minutos: number) => {
      horaDasFotos = paraInstante(horaDasFotos + minutos * 60_000);
    },
    lerFotos: (usuarioId: string = usuario.id) => criarLerFotosDoCampo(dosFotos)({ ...fazenda, usuarioId }),
    trocar: (foto: FotoPendente) =>
      criarTrocarFotoNoCampo({ cofre: cofreFotos, relogio, ids })({ foto, jpegBase64: '/9j/NOVA', ...SEM_LOCAL }),
    ler: async () => {
      const campo = await criarLerCampo({ cofre, relogio })(I.fazenda);
      if (campo === null) throw new Error('sem pacote');
      return campo;
    },
    situacoes: async () => (await cofre.lerFila(I.fazenda)).map(({ situacao }) => situacao),
  };
}

export type Aparelho = ReturnType<typeof montar>;

export const sacosNaFoto = async (aparelho: Aparelho) =>
  (await aparelho.ler()).foto.suplementos.find(({ id }) => id === I.mineral)?.sacos;

export function fecharAparelhos(): void {
  for (const banco of abertos.splice(0)) banco.close();
}

export function correcaoDe(corrigeLancamentoId: string, sacos = 2): FatoDoCampo {
  const fato = distribuicao(sacos);
  if (fato.tipo !== 'distribuicao') throw new Error('tipo');
  return { ...fato, payload: { ...fato.payload, corrigeLancamentoId } };
}
