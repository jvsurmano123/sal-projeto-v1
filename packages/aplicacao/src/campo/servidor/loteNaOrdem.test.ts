import { idDerivado, type FatoDoCampo, type LancamentoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import { batida, compra, distribuicao, morte, SEM_PRODUTO_PRONTO } from '../../testes/fatosEmOrdem.ts';
import { criarRegistrarLancamentos } from './registrarLancamento.ts';

function servidorQueFalhaUmaVez(emQuem: string) {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {}, ...SEM_PRODUTO_PRONTO }));
  let falhou = false;
  const registrar = criarRegistrarLancamentos({
    lancamentos: {
      ...lancamentos,
      gravar: (gravacao) => {
        if (gravacao.lancamento.id !== emQuem || falhou) return lancamentos.gravar(gravacao);
        falhou = true;
        throw new TypeError('defeito de teste');
      },
    },
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  });
  return async (enviados: ReadonlyArray<LancamentoDoCampo>) => {
    const comando = { usuario: usuarioDoCampo('admin'), aparelhoId: 'celular', lancamentos: enviados };
    return (await registrar(comando)).map((lido) => (lido.ok ? lido.valor.situacao : lido.erro.codigo));
  };
}

const PARES: ReadonlyArray<readonly [string, FatoDoCampo, (id: string) => FatoDoCampo]> = [
  ['batida e distribuição do produto dela', batida(5), () => distribuicao(3)],
  ['compra que cria o lote e morte nesse lote', compra(), (id) => morte(idDerivado(id, 1), idDerivado(id, 2))],
];

describe('SAA-263 · placar 1 e 7 · falha passageira no servidor não muda o resultado', () => {
  it.each(PARES)('%s: o segundo espera o primeiro, e os dois entram no reenvio', async (_, primeiro, segundo) => {
    const antes = lancamentoDeTeste(primeiro);
    const depois = lancamentoDeTeste(segundo(antes.id));
    const registrar = servidorQueFalhaUmaVez(antes.id);
    expect(await registrar([antes, depois])).toEqual(['falha_no_servidor', 'falha_no_servidor']);
    expect(await registrar([antes, depois])).toEqual(['aceito', 'aceito']);
  });

  it('o que não depende do defeituoso é gravado na mesma hora', async () => {
    const antes = lancamentoDeTeste(batida(5));
    const deOutroLote = lancamentoDeTeste(morte(I.loteVacas, I.linhaVacas));
    const registrar = servidorQueFalhaUmaVez(antes.id);
    expect(await registrar([antes, deOutroLote])).toEqual(['falha_no_servidor', 'aceito']);
  });

  it('um recusado de vez não prende quem usa o mesmo produto', async () => {
    const recusada = lancamentoDeTeste(batida(5), { diaFato: '2026-09-01' });
    const boa = lancamentoDeTeste(batida(5));
    const distribuida = lancamentoDeTeste(distribuicao(3));
    const registrar = servidorQueFalhaUmaVez('ninguem');
    expect(await registrar([recusada, boa, distribuida])).toEqual(['fora_da_janela_do_campo', 'aceito', 'aceito']);
  });
});
