export function avisoDasFotosNoCelular(quantas: number): string {
  return quantas === 1
    ? '1 foto ainda está no celular. Abra a Central no celular, com internet, para ela subir.'
    : `${String(quantas)} fotos ainda estão no celular. Abra a Central no celular, com internet, para elas subirem.`;
}
