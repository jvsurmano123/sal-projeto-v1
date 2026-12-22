import 'fake-indexeddb/auto';
import { criarRegistrarLancamentos, type ServidorDoCampo } from '@central/aplicacao';
import {
  AGORA_NO_CAMPO,
  batida,
  compra,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarRelogioEmMemoria,
  distribuicao,
  morte,
  SEM_PRODUTO_PRONTO,
} from '@central/aplicacao/testes';
import { falha, idDerivado, sucesso, type FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { afterEach, describe, expect, it } from 'vitest';
import { criarServidor, fecharAparelhos, montar } from './aparelhoDeTeste.ts';

const usuario = usuarioDoCampo('admin');

afterEach(fecharAparelhos);

type Falhas = { readonly chamadas: number; readonly gravacoesDe: string | null };

function servidorInstavel(rede: ReturnType<typeof criarServidor>, falhas: Falhas): ServidorDoCampo {
  let { chamadas, gravacoesDe } = falhas;
  const registrarVarios = criarRegistrarLancamentos({
    lancamentos: {
      ...rede.lancamentos,
      gravar: (gravacao) => {
        if (gravacao.lancamento.id !== gravacoesDe) return rede.lancamentos.gravar(gravacao);
        gravacoesDe = null;
        throw new TypeError('defeito de teste');
      },
    },
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  });
  return {
    ...rede.servidor,
    registrar: async (_, enviados) => {
      if (chamadas > 0) {
        chamadas -= 1;
        return falha({ codigo: 'falha_no_servidor' });
      }
      const gravados = await registrarVarios({ usuario, aparelhoId: 'celular', lancamentos: enviados });
      return sucesso(
        enviados.map(({ id }, posicao) => {
          const gravado = gravados[posicao];
          if (gravado?.ok === true) return { id, situacao: gravado.valor.situacao, erro: null };
          const codigo = gravado?.erro.codigo ?? 'falha_no_servidor';
          const situacao = codigo === 'falha_no_servidor' ? ('nao_processado' as const) : ('recusado' as const);
          return { id, situacao, erro: { codigo, campo: null } };
        }),
      );
    },
  };
}

async function comOPar(primeiro: FatoDoCampo, segundo: (id: string) => FatoDoCampo, naFrente: number) {
  const rede = criarServidor(pacoteDoCampoDeTeste({ versoes: {}, ...SEM_PRODUTO_PRONTO }));
  const aparelho = montar(rede, AGORA_NO_CAMPO, usuario);
  await aparelho.sincronizar();
  for (let vez = 0; vez < naFrente; vez += 1) await aparelho.lancar(morte(I.loteVacas, I.linhaVacas));
  const antes = await aparelho.lancar(primeiro);
  const depois = await aparelho.lancar(segundo(antes));
  return { aparelho, antes, depois };
}

const PARES = [
  { par: 'batida e distribuição', primeiro: batida(5), segundo: () => distribuicao(3) },
  {
    par: 'compra e morte no lote novo',
    primeiro: compra(),
    segundo: (id: string) => morte(idDerivado(id, 1), idDerivado(id, 2)),
  },
];

const CASOS = PARES.flatMap((par) =>
  [0, 1, 10].flatMap((naFrente) => [1, 2, 3, 5, 8].map((chamadas) => ({ ...par, naFrente, chamadas }))),
);

describe('SAA-263 · placar 1 e 7 · falha passageira não fura a ordem da fila', () => {
  it.each(CASOS)('$par, $naFrente na frente, servidor falha $chamadas vezes', async (caso) => {
    const { aparelho } = await comOPar(caso.primeiro, caso.segundo, caso.naFrente);
    const servidor = servidorInstavel(aparelho.rede, { chamadas: caso.chamadas, gravacoesDe: null });
    for (let vez = 0; vez < 10; vez += 1) await aparelho.sincronizar(servidor);
    expect(new Set(await aparelho.situacoes())).toEqual(new Set(['aceito']));
    expect(aparelho.rede.lancamentos.gravados()).toHaveLength(caso.naFrente + 2);
  });

  it.each(PARES)('$par: uma exceção na gravação do primeiro segura só o segundo', async ({ primeiro, segundo }) => {
    const { aparelho, antes } = await comOPar(primeiro, segundo, 1);
    const servidor = servidorInstavel(aparelho.rede, { chamadas: 0, gravacoesDe: antes });
    await aparelho.sincronizar(servidor);
    expect(await aparelho.situacoes()).toEqual(['aceito', 'aguardando_envio', 'aguardando_envio']);
    await aparelho.sincronizar(servidor);
    expect(await aparelho.situacoes()).toEqual(['aceito', 'aceito', 'aceito']);
  });

  it('com a batida sempre com defeito, só a distribuição dela espera e o resto sobe', async () => {
    const { aparelho, antes } = await comOPar(batida(5), () => distribuicao(3), 1);
    await aparelho.lancar(morte(I.loteVacas, I.linhaVacas));
    const estavel = servidorInstavel(aparelho.rede, { chamadas: 0, gravacoesDe: null });
    const semABatida: ServidorDoCampo = {
      ...estavel,
      registrar: (fazendaId, enviados) =>
        enviados.some(({ id }) => id === antes)
          ? Promise.resolve(falha({ codigo: 'falha_no_servidor' }))
          : estavel.registrar(fazendaId, enviados),
    };
    await aparelho.sincronizar(semABatida);
    expect(await aparelho.situacoes()).toEqual(['aceito', 'aguardando_envio', 'aguardando_envio', 'aceito']);
  });

  it('batida recusada de vez não segura a distribuição de outra batida', async () => {
    const { aparelho, antes } = await comOPar(batida(5), () => batida(5), 0);
    await aparelho.lancar(distribuicao(3));
    const recusado = { situacao: 'recusado' as const, erro: { codigo: 'saldo_insuficiente', campo: null } };
    const estavel = servidorInstavel(aparelho.rede, { chamadas: 0, gravacoesDe: null });
    await aparelho.sincronizar({
      ...estavel,
      registrar: async (fazendaId, enviados) => {
        const bons = await estavel.registrar(
          fazendaId,
          enviados.filter(({ id }) => id !== antes),
        );
        return bons.ok ? sucesso([{ id: antes, ...recusado }, ...bons.valor]) : bons;
      },
    });
    expect(await aparelho.situacoes()).toEqual(['recusado', 'aceito', 'aceito']);
  });
});
