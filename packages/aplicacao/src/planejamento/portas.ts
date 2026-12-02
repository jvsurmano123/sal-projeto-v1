import type { RepositorioDeDocumentosDoAno } from '../documento-versionado/portas.ts';
import type { ConteudoDoPlanejamentoForrageiro } from './planejamentoForrageiroConsultado.ts';

export type RepositorioDePlanejamentosForrageiros = RepositorioDeDocumentosDoAno<ConteudoDoPlanejamentoForrageiro>;
