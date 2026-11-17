/**
 * Erros que os executores lançam para dizer ao núcleo da outbox como tratar a
 * falha. Qualquer outro erro é classificado por `classificarErroDeSync`.
 */

/** Regra de negócio recusou. Reenviar não muda nada → "Pendências com problema". */
export class ErroPermanente extends Error {
  readonly codigo?: string;
  constructor(mensagem: string, codigo?: string) {
    super(mensagem);
    this.name = 'ErroPermanente';
    this.codigo = codigo;
  }
}

/** Falha passageira do servidor → backoff com teto. Conta tentativa. */
export class ErroTemporario extends Error {
  readonly codigo?: string;
  constructor(mensagem: string, codigo?: string) {
    super(mensagem);
    this.name = 'ErroTemporario';
    this.codigo = codigo;
  }
}

/** Sem sessão válida (ex.: RPC devolveu NAO_AUTENTICADO). Espera sem contar tentativa. */
export class ErroSemSessao extends Error {
  readonly codigo?: string;
  constructor(mensagem = 'Sem sessão ativa.', codigo = 'NAO_AUTENTICADO') {
    super(mensagem);
    this.name = 'ErroSemSessao';
    this.codigo = codigo;
  }
}

/** A outbox atingiu o limite de itens (5000). O lançamento NÃO foi salvo. */
export class ErroOutboxCheia extends Error {
  constructor(limite: number) {
    super(
      `Há ${limite} lançamentos aguardando envio. Conecte o aparelho à internet para enviar antes de lançar mais.`,
    );
    this.name = 'ErroOutboxCheia';
  }
}

/** Não há espaço de armazenamento no aparelho. O lançamento NÃO foi salvo. */
export class ErroSemEspaco extends Error {
  constructor() {
    super('O aparelho está sem espaço para guardar o lançamento. Libere espaço e tente de novo.');
    this.name = 'ErroSemEspaco';
  }
}
