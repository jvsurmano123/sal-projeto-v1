import { describe, expect, it } from 'vitest';
import { sucesso, type FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { AGORA_NO_CAMPO, criarCofreDoCampoEmMemoria, criarRelogioEmMemoria } from '../../testes/index.ts';
import type { NovoItemDaFila } from './portas.ts';
import { criarSincronizarCampo } from './sincronizarCampo.ts';

const OUTRA_PESSOA = '01900000-0000-4000-8018-000000000099';

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 1,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

function itemDeOutraPessoa(): NovoItemDaFila {
  return {
    fazendaId: I.fazenda,
    autorId: OUTRA_PESSOA,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode',
    situacao: 'aguardando_envio',
    erro: null,
    enviadoEm: null,
    lancamento: lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA }),
  };
}

function montar() {
  const pacote = pacoteDoCampoDeTeste({ versoes: {} });
  const cofre = criarCofreDoCampoEmMemoria();
  const relogio = criarRelogioEmMemoria(AGORA_NO_CAMPO);
  let envios = 0;
  const servidor = {
    lerPacote: () => Promise.resolve(sucesso(pacote)),
    registrar: (_fazendaId: string, enviados: ReadonlyArray<{ readonly id: string }>) => {
      envios += 1;
      return Promise.resolve(
        sucesso(
          enviados.map(({ id }) => ({
            id,
            situacao: 'recusado' as const,
            erro: { codigo: 'autor_desativado', campo: null },
          })),
        ),
      );
    },
    decidir: () => Promise.resolve({ ok: false as const, erro: { codigo: 'sem_conexao' as const } }),
    fichaDaBatida: () => Promise.resolve({ ok: false as const, erro: { codigo: 'sem_conexao' as const } }),
  };
  return {
    cofre,
    sincronizar: criarSincronizarCampo({ cofre, servidor, relogio }),
    envios: () => envios,
  };
}

describe('D-987 · D-956 · fila de outro autor sem par no aparelho', () => {
  it('autor desativado sem par deixa de ser reenviado e fica aguardando revisão', async () => {
    const campo = montar();
    await campo.cofre.guardarPacote(pacoteDoCampoDeTeste({ versoes: {} }));
    await campo.cofre.enfileirar(itemDeOutraPessoa());
    expect(await campo.sincronizar({ fazendaId: I.fazenda })).toEqual({ ok: true, valor: null });
    const [item] = await campo.cofre.lerFila(I.fazenda);
    expect(item?.situacao).toBe('aguardando_revisao');
    expect(item?.erro).toEqual({ codigo: 'autor_desativado', campo: null });
    expect(await campo.sincronizar({ fazendaId: I.fazenda })).toEqual({ ok: true, valor: null });
    expect(campo.envios()).toBe(1);
  });
});
