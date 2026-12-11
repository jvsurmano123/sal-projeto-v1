import assert from 'node:assert/strict';
import { textosDasPaginas } from '../testes/textoDoPdf.ts';
import { gerarPdfDasDespesas, type DocumentoDeDespesas } from './pdfDasDespesas.ts';

const REEMBOLSO: DocumentoDeDespesas = {
  titulo: 'Relatório de reembolso',
  subtitulo: 'Ana Souza · competência janeiro de 2027',
  geradoEm: '10/01/2027 12:00',
  linhas: [
    {
      dia: '2027-01-09',
      descricao: 'Praça BR-158',
      categoria: 'Pedágio',
      destino: 'Fazenda Boa Vista',
      valor: 18.4,
      comprovante: 'Anexo',
    },
    {
      dia: '2027-01-10',
      descricao: 'Km rodado',
      categoria: 'Km',
      destino: 'Fazenda Boa Vista',
      valor: 11.6,
      comprovante: 'Odômetro',
    },
  ],
  total: 30,
  rodape: 'Todas as despesas aprovadas do mês (D-980).\nAs recusadas ficam fora do reembolso.',
};

const EXTRATO: DocumentoDeDespesas = {
  titulo: 'Extrato de despesas repassadas',
  subtitulo: 'Cliente Boa Vista · competência janeiro de 2027',
  geradoEm: '10/01/2027 12:00',
  linhas: [
    {
      dia: '2027-01-09',
      descricao: 'Pedágio',
      categoria: 'Pedágio',
      destino: 'Fazenda Boa Vista',
      valor: 12,
      comprovante: 'Anexo',
    },
  ],
  total: 12,
  rodape: 'Só as partes repassadas ao cliente entram neste extrato (D-980).',
};

async function textoDe(documento: DocumentoDeDespesas) {
  const pdf = await gerarPdfDasDespesas(documento);
  assert.equal(new TextDecoder().decode(pdf.slice(0, 5)), '%PDF-');
  return (await textosDasPaginas(pdf)).flat().join(' | ');
}

Deno.test('E3 · PDF de reembolso e PDF de extrato (D-980)', async (t) => {
  await t.step('reembolso traz data, visita, tipo, comprovante e total', async () => {
    const texto = await textoDe(REEMBOLSO);
    assert.match(texto, /Relatório de reembolso/);
    assert.match(texto, /Gerado em 10\/01\/2027 12:00/);
    assert.match(texto, /09\/01\/2027/);
    assert.match(texto, /Pedágio · Praça BR-158/);
    assert.match(texto, /Fazenda Boa Vista/);
    assert.match(texto, /Anexo/);
    assert.match(texto, /Odômetro/);
    assert.match(texto, /R\$\s18,40/);
    assert.match(texto, /Total/);
    assert.match(texto, /R\$\s30,00/);
  });

  await t.step('extrato traz o cliente, a parte repassada e o total', async () => {
    const texto = await textoDe(EXTRATO);
    assert.match(texto, /Extrato de despesas repassadas/);
    assert.match(texto, /Cliente Boa Vista/);
    assert.match(texto, /12,00/);
    assert.match(texto, /Só as partes repassadas ao cliente/);
  });
});
