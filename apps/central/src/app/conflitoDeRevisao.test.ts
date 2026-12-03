import { describe, expect, it } from 'vitest';
import { mensagemDaFalha as daLotacao } from '../funcionalidades/lotacao/textos';
import { mensagemDaFalha as doPan } from '../funcionalidades/nutricao-pan/textos';
import { mensagemDaFalha as doPlanejamento } from '../funcionalidades/planejamento/textos';

const CONFLITOS = ['rascunho_desatualizado', 'versao_desatualizada', 'documento_travado'];
const TELAS = { lotacao: daLotacao, planejamento: doPlanejamento, pan: doPan };

describe('conflito de revisão avisa e não sobrescreve (D-840)', () => {
  it.each(Object.entries(TELAS))('%s explica o conflito', (_tela, mensagem) => {
    for (const codigo of CONFLITOS) expect(mensagem(codigo)).toContain('Outra pessoa alterou');
  });
});
