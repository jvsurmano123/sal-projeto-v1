import { describe, expect, it } from 'vitest';
import { DOMINIO_INTERNO, ehEmailDoDominioInterno, emailInternoDoUsuario } from './emailInterno.ts';

describe('D-986 · e-mail interno da pessoa sem e-mail', () => {
  it('deriva o endereço interno do nome de usuário, sem acento e em minúsculas', () => {
    expect(emailInternoDoUsuario('  Joao.Silva ')).toBe(`joao.silva@${DOMINIO_INTERNO}`);
  });

  it('reconhece o domínio interno sem confundir com um domínio parecido', () => {
    expect(ehEmailDoDominioInterno(`maria@${DOMINIO_INTERNO}`)).toBe(true);
    expect(ehEmailDoDominioInterno(`maria@${DOMINIO_INTERNO}.evil.test`)).toBe(false);
    expect(ehEmailDoDominioInterno('maria@central.com.br')).toBe(false);
  });
});
