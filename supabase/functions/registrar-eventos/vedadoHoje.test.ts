import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDosEventosRegistrados } from '@central/contratos';
import type { FatoDoCampo, PerfilDaFazenda, UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO, lancamentoDeTeste, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { montarServidorDoCampoEmMemoria } from '../_compartilhado/testes/campoEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirRegistrarEventos } from './registrarEventos.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDosEventosRegistrados);
const SEGREDO = 'a'.repeat(43);

const PACOTE = pacoteDoCampoDeTeste({
  versoes: {},
  vedacoesPlanejadas: [
    {
      id: '00000000-0000-4000-8953-000000000021',
      pastoId: IDS_DO_CAMPO.pastoBuriti,
      inicio: '2026-12-01',
      fim: '2027-01-31',
      motivo: 'vedacao',
    },
  ],
});

const VEDADO_HOJE: FatoDoCampo = {
  tipo: 'vedacao',
  payload: {
    pastoId: IDS_DO_CAMPO.pastoBuriti,
    inicio: '2026-12-03',
    fim: '2027-01-31',
    motivo: 'vedacao',
    motivoOutro: null,
    realizado: true,
  },
};

async function enviarComo(perfil: PerfilDaFazenda, usuario?: UsuarioParaAutorizar) {
  const { servidor, lancamentos } = montarServidorDoCampoEmMemoria(perfil, [], {
    pacote: PACOTE,
    ...(usuario === undefined ? {} : { usuario }),
  });
  const corpo = {
    fazendaId: IDS_DO_CAMPO.fazenda,
    aparelhoId: 'celular-a',
    segredoDoAparelho: SEGREDO,
    eventos: [lancamentoDeTeste(VEDADO_HOJE)],
  };
  const { status, corpo: resposta } = await chamarFuncao(definirRegistrarEventos(servidor), corpo);
  const lida = esquemaDaResposta.parse(resposta);
  assert.equal(status, 200);
  assert.ok(lida.ok);
  const resultados = lida.dados.resultados.map(({ situacao, erro }) => [situacao, erro?.codigo ?? null]);
  return { resultados, gravados: lancamentos.gravados().length };
}

function daMaxima(papel: 'consultor_responsavel' | 'dono_cliente'): UsuarioParaAutorizar {
  return { id: 'usuario-da-maxima', vinculos: [{ papel, fazendaId: IDS_DO_CAMPO.fazenda }], equipeMaxima: [] };
}

Deno.test('D-953 · vedado hoje no servidor', async (t) => {
  for (const perfil of ['capataz', 'gerente'] as const) {
    await t.step(`o servidor aceita o vedado hoje do ${perfil}`, async () => {
      const { resultados, gravados } = await enviarComo(perfil);
      assert.deepEqual(resultados, [['aceito', null]]);
      assert.equal(gravados, 1);
    });
  }

  for (const perfil of ['vaqueiro', 'suplementador', 'admin', 'leitura'] as const) {
    await t.step(`o servidor recusa o vedado hoje do ${perfil}`, async () => {
      const { resultados, gravados } = await enviarComo(perfil);
      assert.deepEqual(resultados, [['recusado', 'acao_fora_do_perfil']]);
      assert.equal(gravados, 0);
    });
  }

  for (const papel of ['consultor_responsavel', 'dono_cliente'] as const) {
    await t.step(`o servidor recusa o vedado hoje do ${papel}`, async () => {
      const { resultados, gravados } = await enviarComo('capataz', daMaxima(papel));
      assert.deepEqual(resultados, [['recusado', 'acao_fora_do_perfil']]);
      assert.equal(gravados, 0);
    });
  }
});
