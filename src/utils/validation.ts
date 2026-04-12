export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validarQuantidade(
  quantidade: number,
  disponivel: number
): ValidationResult {
  const errors: string[] = [];

  if (quantidade <= 0) {
    errors.push('Quantidade deve ser maior que zero');
  }

  if (!Number.isInteger(quantidade)) {
    errors.push('Quantidade deve ser um número inteiro');
  }

  if (quantidade > disponivel) {
    errors.push(
      `Quantidade excede o disponível: ${quantidade}/${disponivel}`
    );
  }

  return { valid: errors.length === 0, errors };
}

export function validarDestinos(destinos: {
  pasture_destino_id: string;
  pasture_destino_nome: string;
  quantidade: number;
}[]): ValidationResult {
  const errors: string[] = [];

  if (destinos.length === 0) {
    errors.push('Selecione pelo menos um destino');
    return { valid: false, errors };
  }

  const ids = destinos.map((d) => d.pasture_destino_id);
  const idsUnicos = new Set(ids);
  if (idsUnicos.size !== ids.length) {
    errors.push('Não é possível selecionar o mesmo destino múltiplas vezes');
  }

  for (const destino of destinos) {
    if (!destino.pasture_destino_id) {
      errors.push(`Destino sem ID válido`);
    }
    if (destino.quantidade <= 0) {
      errors.push(`Quantidade para ${destino.pasture_destino_nome} deve ser maior que zero`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validarPasto(
  pastureId: string | null,
  lotesDisponiveis: { pasture_id: string; animal_count: number }[]
): ValidationResult {
  const errors: string[] = [];

  if (!pastureId) {
    errors.push('Selecione um pasto de origem');
    return { valid: false, errors };
  }

  const lote = lotesDisponiveis.find((l) => l.pasture_id === pastureId);
  if (!lote || lote.animal_count <= 0) {
    errors.push('Pasto selecionado não possui lotes disponíveis');
  }

  return { valid: errors.length === 0, errors };
}

export function validarTransferencia(params: {
  origemId: string | null;
  tipo: 'total' | 'parcial';
  quantidadeTotal: number;
  quantidadeDisponivel: number;
  destinos: {
    pasture_destino_id: string;
    pasture_destino_nome: string;
    quantidade: number;
  }[];
}): ValidationResult {
  const errors: string[] = [];

  if (!params.origemId) {
    errors.push('Selecione um pasto de origem');
  }

  if (params.tipo === 'total') {
    const qtd = params.quantidadeDisponivel;
    if (qtd <= 0) {
      errors.push('Pasto de origem não possui animais disponíveis');
    }
  } else {
    const qtdResult = validarQuantidade(params.quantidadeTotal, params.quantidadeDisponivel);
    if (!qtdResult.valid) {
      errors.push(...qtdResult.errors);
    }
  }

  const destinosResult = validarDestinos(params.destinos);
  if (!destinosResult.valid) {
    errors.push(...destinosResult.errors);
  }

  const somaDestinos = params.destinos.reduce((s, d) => s + d.quantidade, 0);
  if (params.tipo === 'parcial' && somaDestinos !== params.quantidadeTotal) {
    errors.push(
      `Soma dos destinos (${somaDestinos}) não corresponde à quantidade total (${params.quantidadeTotal})`
    );
  }

  if (params.tipo === 'total') {
    const somaDestinosTotal = params.destinos.reduce((s, d) => s + d.quantidade, 0);
    if (somaDestinosTotal !== params.quantidadeDisponivel) {
      errors.push(
        `Na transferência total, a soma dos destinos deve ser igual ao total disponível (${params.quantidadeDisponivel})`
      );
    }
  }

  return { valid: errors.length === 0, errors };
}
