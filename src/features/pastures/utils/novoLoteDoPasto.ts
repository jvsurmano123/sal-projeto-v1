/** Campos do lote criado direto pela tela do pasto ("Criar e Associar ao Pasto"). */
export interface NovoLoteDoPasto {
  name: string;
  /** Texto digitado (inteiro) */
  animalCount: string;
  supplementId: string;
  animalCategory: string;
  animalSex: string;
  /** Texto digitado (aceita decimais) */
  averageWeight: string;
}

export function novoLoteVazio(): NovoLoteDoPasto {
  return {
    name: '',
    animalCount: '',
    supplementId: '',
    animalCategory: '',
    animalSex: '',
    averageWeight: '',
  };
}
