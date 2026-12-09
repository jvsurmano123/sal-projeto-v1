import type { EnvelopeDoLancamento, FatoDoCampo, LancamentoDoCampo } from '../campo/lancamento.ts';
import type { LinhaDoLote, PacoteDoCampo } from '../campo/pacoteDoCampo.ts';
import type { PerfilDaFazenda, ExcecoesDoUsuario, UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { IDS_DO_CAMPO as I } from './idsDoCampoDeTeste.ts';
import { CADASTRO_DO_CAMPO_DE_TESTE, ROTINA_DO_CAMPO_DE_TESTE } from './cadastroDoCampoDeTeste.ts';

export const HOJE_NO_CAMPO = '2026-12-03';

function linha(id: string, categoriaId: string, resto: Partial<LinhaDoLote>): LinhaDoLote {
  return {
    id,
    categoriaId,
    sexo: 'macho',
    era: '2025-06-01',
    racaId: I.nelore,
    racaFazendaId: null,
    cabecas: 100,
    pesoMedioKg: null,
    pesoDia: null,
    pesoEstimado: false,
    ...resto,
  };
}

const LOTES = {
  lotes: [
    {
      id: I.loteVacas,
      codigo: 'L-0001',
      nome: 'Vacas',
      pastoId: I.pastoBuriti,
      ativo: true,
      composicao: [linha(I.linhaVacas, I.vaca, { sexo: 'femea', cabecas: 80, era: '2020-01-01' })],
    },
    {
      id: I.loteGarrotes,
      codigo: 'L-0002',
      nome: 'Garrotes',
      pastoId: I.pastoBuriti,
      ativo: true,
      composicao: [linha(I.linhaGarrotes, I.garrote, {})],
    },
    {
      id: I.loteSul,
      codigo: 'L-0003',
      nome: 'Garrotes do Sul',
      pastoId: I.pastoSul,
      ativo: true,
      composicao: [linha(I.linhaSul, I.garrote, { cabecas: 50, pesoMedioKg: 250, pesoDia: '2026-11-01' })],
    },
  ],
} satisfies Partial<PacoteDoCampo>;

export function pacoteDoCampoDeTeste(mudancas: Partial<PacoteDoCampo> = {}): PacoteDoCampo {
  return {
    fazendaId: I.fazenda,
    nome: 'Fazenda de Teste',
    fuso: 'America/Cuiaba',
    geradoEm: '2026-12-03T10:00:00.000Z',
    sequencia: 10,
    versoes: { [`lote:${I.loteGarrotes}`]: 4 },
    eventos: [],
    currais: [],
    sistemasDeTerminacao: [],
    capatazes: [],
    ...CADASTRO_DO_CAMPO_DE_TESTE,
    ...ROTINA_DO_CAMPO_DE_TESTE,
    ...LOTES,
    ...mudancas,
  };
}

const DIGITOS_DO_CONTADOR = 8;

let proximo = 0;

export function lancamentoDeTeste(fato: FatoDoCampo, mudancas: Partial<EnvelopeDoLancamento> = {}): LancamentoDoCampo {
  proximo += 1;
  const sufixo = String(proximo).padStart(DIGITOS_DO_CONTADOR, '0');
  return {
    id: `01900000-0000-7000-8000-${sufixo}0000`,
    fazendaId: I.fazenda,
    diaFato: HOJE_NO_CAMPO,
    registradoEm: '2026-12-03T12:00:00.000Z',
    payloadVersao: 3,
    regraVersao: '1',
    versoesConhecidas: {},
    ...fato,
    ...mudancas,
  };
}

export function usuarioDoCampo(
  perfil: PerfilDaFazenda,
  retiros: ReadonlyArray<string> = [I.retiroNorte],
  excecoes?: ExcecoesDoUsuario,
): UsuarioParaAutorizar {
  return {
    id: I.usuario,
    vinculos: [
      {
        papel: 'usuario_fazenda',
        fazendaId: I.fazenda,
        perfil,
        retiros,
        ...(excecoes === undefined ? {} : { excecoes }),
      },
    ],
    equipeMaxima: [],
  };
}
