import assert from 'node:assert/strict';
import type { LinhaDeLog } from '../log.ts';
import { escreverLogNoConsole } from './escritorDeLogNoConsole.ts';

const LINHA: LinhaDeLog = {
  nivel: 'info',
  mensagem: 'requisição atendida',
  funcao: 'publicar-documento',
  requisicao_id: 'requisicao-1',
  usuario_id: 'usuario-1',
  fazenda_id: null,
  evento_id: null,
  origem: 'app',
  versao_app: '1.4.0',
  aparelho_id: null,
  duracao_ms: 12,
  status: 200,
  erro_tipo: null,
};

function capturarConsole(executar: () => void) {
  const saida: string[] = [];
  const erros: string[] = [];
  const { log: logOriginal, error: erroOriginal } = console;
  console.log = (texto: string) => saida.push(texto);
  console.error = (texto: string) => erros.push(texto);
  try {
    executar();
  } finally {
    console.log = logOriginal;
    console.error = erroOriginal;
  }
  return { saida, erros };
}

Deno.test('ENG-150 · o escritor de log grava uma linha JSON por acontecimento', async (t) => {
  await t.step('info, debug e aviso vão para a saída padrão como JSON', () => {
    const { saida, erros } = capturarConsole(() => {
      escreverLogNoConsole(LINHA);
    });

    assert.deepEqual(
      saida.map((texto): unknown => JSON.parse(texto)),
      [LINHA],
    );
    assert.deepEqual(erros, []);
  });

  await t.step('erro vai para a saída de erro, também como JSON', () => {
    const { saida, erros } = capturarConsole(() => {
      escreverLogNoConsole({ ...LINHA, nivel: 'erro', status: 500 });
    });

    assert.deepEqual(saida, []);
    assert.deepEqual(
      erros.map((texto): unknown => JSON.parse(texto)),
      [{ ...LINHA, nivel: 'erro', status: 500 }],
    );
  });
});
