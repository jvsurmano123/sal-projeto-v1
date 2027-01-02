import {
  criarPadroesDocumentaisEmMemoria,
  criarRelogioEmMemoria,
  padroesDocumentaisNaVersao1,
} from '@central/aplicacao/testes';
import { roteiroParaAparelhoAntigo } from '@central/contratos';
import { medidaDoItem, versaoVigente, type ConteudoDoRoteiroDeVisita } from '@central/dominio';
import { fireEvent, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { abrirComoPapel, AGORA_DE_TESTE, CENTRAL_COMPLETA, CONSULTOR_DE_TESTE } from '../../app/cenarioDeTeste';
import { esquemaAntigoDoPacoteDoConsultor } from './pacoteDoConsultorAntigoDeTeste.ts';

const MEDIDA = { forma: 'por_pasto', unidade: 'L/h', alvo: { sentido: 'minimo', valor: 22.5 } };

function lerNoAparelhoAntigo(roteiro: ConteudoDoRoteiroDeVisita) {
  return esquemaAntigoDoPacoteDoConsultor.safeParse({ roteiro, agenda: [], acoes: [], pessoas: [] });
}

async function publicarPeloEditor() {
  const padroesDocumentais = criarPadroesDocumentaisEmMemoria({
    autor: { id: CONSULTOR_DE_TESTE.usuarioId, vinculos: [], equipeMaxima: ['diretoria_tecnica'] },
    relogio: criarRelogioEmMemoria(AGORA_DE_TESTE),
    iniciais: padroesDocumentaisNaVersao1(),
  });
  abrirComoPapel('diretoria_tecnica', '/padroes/roteiro-de-visita', { flags: CENTRAL_COMPLETA, padroesDocumentais });
  fireEvent.click(await screen.findByRole('button', { name: 'Criar rascunho v2' }));
  fireEvent.click(screen.getByRole('button', { name: 'Nova pergunta em 2 · Pastagem' }));
  for (const [rotulo, value] of [
    ['Pergunta', 'Vazão da aguada'],
    ['Tipo de resposta', 'por_pasto'],
    ['Unidade', 'L/h'],
    ['Alvo', 'minimo'],
    ['Valor do alvo', '22,5'],
  ] as const) {
    fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
  await screen.findByText('Versão publicada.');
  const documento = padroesDocumentais.documento('roteiro_visita');
  return documento === undefined ? undefined : versaoVigente(documento)?.conteudo;
}

it('SAA-267 · placares 3, 5 e 21 · o que o editor publica chega inteiro ao aparelho antigo sem a chave medida', async () => {
  const publicado = await publicarPeloEditor();
  if (publicado?.tipo !== 'roteiro_visita') throw new Error('sem roteiro publicado');
  const itens = publicado.secoes.flatMap((secao) => secao.itens);
  expect(itens.at(-1)?.medida).toEqual(MEDIDA);
  expect(lerNoAparelhoAntigo(publicado).success).toBe(false);
  const antigo = lerNoAparelhoAntigo(roteiroParaAparelhoAntigo(publicado));
  expect(antigo.success).toBe(true);
  expect(antigo.data?.roteiro.secoes.flatMap((secao) => secao.itens).map(medidaDoItem)).toEqual(
    itens.map(({ medida }) => medida),
  );
});
