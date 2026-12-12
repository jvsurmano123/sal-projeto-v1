import assert from 'node:assert/strict';
import type { ContratoArquivoRegistrado } from '@central/aplicacao';
import { esquemaDeRespostaDaFuncao, esquemaDoPdfDoContratoGuardado } from '@central/contratos';
import { sucesso, type Contrato } from '@central/dominio';
import { ligarPdfDosContratos } from '../_compartilhado/pdfDosContratos.ts';
import { criarRepositorioEmMemoria } from '../_compartilhado/testes/gestaoEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGuardarPdfDoContrato } from './guardarPdfDoContrato.ts';

const CONTRATO_ID = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const CLIENTE_ID = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const ARQUIVO_ID = '0190f3a2-7c4e-7a10-9b1d-0000000000e1';
const esquema = esquemaDeRespostaDaFuncao(esquemaDoPdfDoContratoGuardado);
const PDF = btoa('%PDF-1.7\n%assinado\n');

const CONTRATO: Contrato = {
  id: CONTRATO_ID,
  clienteId: CLIENTE_ID,
  versao: 1,
  inicio: '2027-01-01',
  fim: '2028-01-01',
  renovacao: 'manual',
  fazendas: [{ fazendaId: FAZENDA_DA_CARTEIRA, frequencia: 'mensal' }],
  mensalidade: 1000,
  situacao: 'vigente',
};

const GESTOR_DA_REGIAO: PerfilDeTeste = {
  equipeMaxima: ['gestor'],
  vinculos: [{ papel: 'gestor_regiao', fazendaId: FAZENDA_DA_CARTEIRA }],
};
const GESTOR_DE_OUTRA_REGIAO: PerfilDeTeste = {
  equipeMaxima: ['gestor'],
  vinculos: [{ papel: 'gestor_regiao', fazendaId: FAZENDA_DE_OUTRA_CARTEIRA }],
};
const DIRETORIA_DA_FAZENDA: PerfilDeTeste = {
  equipeMaxima: ['diretoria'],
  vinculos: [{ papel: 'diretoria', fazendaId: FAZENDA_DA_CARTEIRA }],
};

function montar(perfil: PerfilDeTeste) {
  const guardados = new Map<string, ContratoArquivoRegistrado>();
  const servidor = ligarPdfDosContratos(
    (id) => Promise.resolve({ id, ...perfil }),
    criarRepositorioEmMemoria([CONTRATO]),
    {
      buscar: (id) => Promise.resolve(sucesso(guardados.get(id) ?? null)),
      registrar: (arquivo, pdf) => {
        const registrado: ContratoArquivoRegistrado = {
          ...arquivo,
          caminho: `${arquivo.clienteId}/${arquivo.contratoId}/${arquivo.id}.pdf`,
          sha256: 'a'.repeat(64),
          bytes: pdf.length,
          enviadoEm: '2027-01-10T16:00:00.000Z',
        };
        guardados.set(arquivo.id, registrado);
        return Promise.resolve(sucesso(registrado));
      },
    },
  );
  return { funcao: definirGuardarPdfDoContrato(servidor), guardados };
}

const pedido = (mudancas: object = {}) => ({ id: ARQUIVO_ID, contratoId: CONTRATO_ID, pdfBase64: PDF, ...mudancas });

Deno.test('D-622 · T-304 · guardar-pdf-do-contrato', async (t) => {
  await t.step('o gestor da região guarda o PDF assinado uma vez só', async () => {
    const { funcao, guardados } = montar(GESTOR_DA_REGIAO);
    const primeira = await chamarFuncao(funcao, pedido());
    const segunda = await chamarFuncao(funcao, pedido());
    assert.equal(primeira.status, 200);
    const dados = {
      id: ARQUIVO_ID,
      contratoId: CONTRATO_ID,
      caminho: `${CLIENTE_ID}/${CONTRATO_ID}/${ARQUIVO_ID}.pdf`,
      bytes: atob(PDF).length,
      enviadoEm: '2027-01-10T16:00:00.000Z',
    };
    assert.deepEqual(esquema.parse(primeira.corpo), { ok: true, dados: { ...dados, repeticao: 'primeira_vez' } });
    assert.equal(segunda.status, 200);
    assert.deepEqual(esquema.parse(segunda.corpo), { ok: true, dados: { ...dados, repeticao: 'ja_guardado' } });
    assert.equal(guardados.size, 1);
  });

  await t.step('a diretoria também guarda', async () => {
    assert.equal((await chamarFuncao(montar(DIRETORIA_DA_FAZENDA).funcao, pedido())).status, 200);
  });

  await t.step('gestor de outra região e consultor são recusados: 403 e nada guardado', async () => {
    for (const perfil of [GESTOR_DE_OUTRA_REGIAO, CONSULTOR_DA_FAZENDA]) {
      const { funcao, guardados } = montar(perfil);
      const { status } = await chamarFuncao(funcao, pedido());
      assert.equal(status, 403);
      assert.equal(guardados.size, 0);
    }
  });

  await t.step('arquivo que não é PDF é recusado; entrada fora do formato dá 400; sem sessão dá 401', async () => {
    const { funcao, guardados } = montar(GESTOR_DA_REGIAO);
    const naoPdf = await chamarFuncao(funcao, pedido({ pdfBase64: btoa('GIF89a qualquer') }));
    assert.equal(naoPdf.status, 422);
    assert.deepEqual(naoPdf.corpo, { ok: false, erros: [{ codigo: 'pdf_do_contrato_invalido' }] });
    assert.equal((await chamarFuncao(funcao, pedido({ contratoId: 'x' }))).status, 400);
    assert.equal((await chamarFuncao(funcao, pedido(), '')).status, 401);
    assert.equal(guardados.size, 0);
  });
});
