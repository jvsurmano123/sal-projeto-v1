import type { EscritorDeLog } from '../log.ts';

export const escreverLogNoConsole: EscritorDeLog = (linha) => {
  const texto = JSON.stringify(linha);
  if (linha.nivel === 'erro') console.error(texto);
  else console.log(texto);
};
