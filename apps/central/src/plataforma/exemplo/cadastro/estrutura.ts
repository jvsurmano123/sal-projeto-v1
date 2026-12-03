import type { DadosDaEstruturaDaTelaDeCadastro } from '@central/aplicacao';

export const ESTRUTURA_DE_EXEMPLO: DadosDaEstruturaDaTelaDeCadastro = {
  fazenda: 'Fazenda Boa Vista',
  sistemasDeTerminacao: 4,
  racas: 3,
  retiros: [
    { id: 'sede', nome: 'Sede', pastos: 18, capataz: 'Zé Luiz', currais: 3, cochos: 26, pluviometros: 1 },
    { id: 'novo', nome: 'Retiro Novo', pastos: 14, capataz: 'Dito', currais: 0, cochos: 0, pluviometros: 0 },
    { id: 'aroeira', nome: 'Retiro Aroeira', pastos: 9, capataz: null, currais: 0, cochos: 0, pluviometros: 0 },
    { id: 'confinamento', nome: 'Confinamento', pastos: 0, capataz: null, currais: 12, cochos: 0, pluviometros: 0 },
  ],
  pastos: [
    { id: 'p12', retiroId: 'sede', nome: 'Pasto 12', areaHa: 48.2, areaEstimada: 'nao', capacidadeUa: 72, capim: 'Mombaça', cochos: 2 },
    { id: 'p13', retiroId: 'sede', nome: 'Pasto 13', areaHa: 51.7, areaEstimada: 'nao', capacidadeUa: 78, capim: 'Mombaça', cochos: 2 },
    { id: 'aroeira', retiroId: 'sede', nome: 'Aroeira', areaHa: 62, areaEstimada: 'sim', capacidadeUa: null, capim: 'Braquiarão', cochos: 1 },
    { id: 'brejao', retiroId: 'sede', nome: 'Brejão', areaHa: 39.5, areaEstimada: 'nao', capacidadeUa: 55, capim: 'Humidícola', cochos: 1 },
    { id: 'capao', retiroId: 'sede', nome: 'Capão Seco', areaHa: 44.1, areaEstimada: 'nao', capacidadeUa: 60, capim: 'Braquiarão', cochos: 1 },
    { id: 'piquete1', retiroId: 'sede', nome: 'Piquete 1', areaHa: 6.8, areaEstimada: 'nao', capacidadeUa: 12, capim: 'Tifton 85', cochos: 0 },
  ],
};
