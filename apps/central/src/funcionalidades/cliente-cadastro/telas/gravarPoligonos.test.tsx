import type { ComandoDePasto } from '@central/aplicacao';
import type { GeometriaDoPasto } from '@central/contratos';
import { sucesso } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { gravarPoligonos } from './gravarPoligonosDaImportacao.ts';

const POLIGONO = {
  id: 'poly-1',
  nome: 'Pasto 1',
  retiroId: 'retiro-1',
  areaHa: 118.5,
  pontos: '0,0 1,0 1,1 0,0',
};

const ESTRUTURA = {
  fazenda: 'Fazenda de teste',
  retiros: [
    { id: 'retiro-1', nome: 'Sede', pastos: 0, capataz: null, capatazes: [], currais: 0, cochos: 0, pluviometros: 0 },
  ],
  pastos: [],
  currais: [],
  cochos: [],
  pluviometros: [],
  sistemasDeTerminacao: [],
  capatazes: [],
  racas: 0,
};

describe('D-204 · gravar os polígonos da importação', () => {
  it('cria o pasto com a calculada guardada e marcada como a que vale', async () => {
    let comando: ComandoDePasto | null = null;
    const resultado = await gravarPoligonos({
      enviarPasto: ({ comando: enviado }) => {
        comando = enviado;
        return Promise.resolve(sucesso(null));
      },
      guardarGeometria: () => Promise.resolve(sucesso(null)),
      novoId: () => {
        return 'id-1';
      },
      fazendaId: 'fazenda-1',
      estrutura: ESTRUTURA,
      importacao: {
        conteudo: {
          arquivo: 'pastos.kml',
          tamanhoKb: 1,
          retiros: ESTRUTURA.retiros,
          retiroPadraoId: 'retiro-1',
          poligonosOcultos: 0,
          poligonos: [POLIGONO],
        },
        geometrias: new Map<string, GeometriaDoPasto>(),
      },
      escolhidos: [POLIGONO],
    });

    expect(resultado).toEqual({ criados: 1, pulados: 0, parou: false });
    expect(comando).toEqual({
      fazendaId: 'fazenda-1',
      retiroId: 'retiro-1',
      nome: 'Pasto 1',
      areaHa: 118.5,
      areaCalculadaHa: 118.5,
      valeACalculada: true,
      pastoId: null,
      modo: 'cadastrar',
    });
  });
});
