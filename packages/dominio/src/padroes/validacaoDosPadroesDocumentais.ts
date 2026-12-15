import type { DiaDaFazenda } from '../compartilhado/datas.ts';
import { limiteLegivelPeloMotor } from '../derivados/limites.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  editarRascunho,
  publicarRascunho,
  criarDocumentoVersionado,
  type ErroDePublicacao,
} from '../documento-versionado/documentoVersionado.ts';
import {
  VERSAO_REGRA_DOS_PADROES_DOCUMENTAIS,
  type ConteudoDaSaude,
  type ConteudoDasMetas,
  type ConteudoDoPadraoDocumental,
  type ConteudoDoRoteiroDeVisita,
  type ConteudoDosFatores,
  type ConteudoDosPops,
  type DocumentoDoPadraoDocumental,
} from './padroesDocumentais.ts';

export type ErroDoPadraoDocumental =
  | { readonly codigo: 'padrao_sem_itens' }
  | { readonly codigo: 'texto_obrigatorio'; readonly campo: string }
  | { readonly codigo: 'id_repetido'; readonly id: string }
  | { readonly codigo: 'numero_invalido'; readonly campo: string }
  | { readonly codigo: 'tolerancia_com_maximo_menor_que_minimo'; readonly id: string }
  | { readonly codigo: 'pesos_nao_somam_100'; readonly soma: number }
  | { readonly codigo: 'componente_da_saude_desconhecido'; readonly id: string }
  | { readonly codigo: 'componente_da_saude_faltando'; readonly id: string }
  | { readonly codigo: 'faixas_da_saude_invertidas' }
  | { readonly codigo: 'parametros_da_saude_invalidos' }
  | { readonly codigo: 'indicador_sem_faixa_na_meta'; readonly id: string }
  | { readonly codigo: 'tela_invalida'; readonly tela: string }
  | { readonly codigo: 'limite_ilegivel_pelo_motor'; readonly id: string };

type Erro = ErroDoPadraoDocumental | null;

const SOMA_DOS_PESOS = 100;

const DIAS_DO_ANO = 365;

function inteiroAte(valor: number, maximo: number): boolean {
  return Number.isInteger(valor) && valor >= 0 && valor <= maximo;
}

const COMPONENTES_DO_PESO = ['resultados', 'alertas', 'rotina', 'satisfacao'] as const;

function primeiro(...erros: ReadonlyArray<() => Erro>): Erro {
  for (const erro of erros) {
    const encontrado = erro();
    if (encontrado !== null) return encontrado;
  }
  return null;
}

function semTexto(campos: Readonly<Record<string, string>>): Erro {
  const vazio = Object.entries(campos).find(([, valor]) => valor.trim() === '');
  return vazio === undefined ? null : { codigo: 'texto_obrigatorio', campo: vazio[0] };
}

function idRepetido(ids: ReadonlyArray<string>): Erro {
  const repetido = ids.find((id, indice) => ids.indexOf(id) !== indice);
  return repetido === undefined ? null : { codigo: 'id_repetido', id: repetido };
}

function semItens(quantidade: number): Erro {
  return quantidade === 0 ? { codigo: 'padrao_sem_itens' } : null;
}

function numeroInvalido(campo: string, valor: number, minimo: number): Erro {
  return Number.isFinite(valor) && valor >= minimo ? null : { codigo: 'numero_invalido', campo };
}

function cadaUm<T>(itens: ReadonlyArray<T>, conferir: (item: T) => Erro): Erro {
  return primeiro(...itens.map((item) => () => conferir(item)));
}

function erroDosFatores({ fatores, tolerancias }: ConteudoDosFatores): Erro {
  return primeiro(
    () => semItens(fatores.length),
    () => idRepetido(fatores.map(({ escore }) => String(escore))),
    () => idRepetido(tolerancias.map(({ id }) => id)),
    () =>
      cadaUm(fatores, (f) => semTexto({ rotulo: f.rotulo }) ?? numeroInvalido(`fator ${String(f.escore)}`, f.fator, 0)),
    () =>
      cadaUm(tolerancias, (t) =>
        primeiro(
          () => semTexto({ suplemento: t.suplemento }),
          () => numeroInvalido(`mínimo de ${t.suplemento}`, t.minimo, 0),
          () => (t.maximo < t.minimo ? { codigo: 'tolerancia_com_maximo_menor_que_minimo', id: t.id } : null),
        ),
      ),
  );
}

function erroDasMetas({ indicadores }: ConteudoDasMetas): Erro {
  return primeiro(
    () => semItens(indicadores.length),
    () => idRepetido(indicadores.map(({ id }) => id)),
    () =>
      cadaUm(indicadores, (indicador) =>
        primeiro(
          () => semTexto({ nome: indicador.nome, unidade: indicador.unidade }),
          () => cadaUm(indicador.faixas, (f) => semTexto({ faixa: f.texto }) ?? numeroInvalido('peso', f.peso, 1)),
          () =>
            indicador.faixas.some(({ estado }) => estado === 'ok')
              ? null
              : { codigo: 'indicador_sem_faixa_na_meta', id: indicador.id },
        ),
      ),
  );
}

function erroDosPesosDaSaude({ pesos }: ConteudoDaSaude): Erro {
  const soma = pesos.reduce((total, { percentual }) => total + percentual, 0);
  const desconhecido = pesos.find(({ id }) => !COMPONENTES_DO_PESO.some((componente) => componente === id));
  const faltando = COMPONENTES_DO_PESO.find((componente) => !pesos.some(({ id }) => id === componente));
  return primeiro(
    () => semItens(pesos.length),
    () => (desconhecido === undefined ? null : { codigo: 'componente_da_saude_desconhecido', id: desconhecido.id }),
    () => (faltando === undefined ? null : { codigo: 'componente_da_saude_faltando', id: faltando }),
    () => idRepetido(pesos.map(({ id }) => id)),
    () => cadaUm(pesos, (p) => semTexto({ rotulo: p.rotulo }) ?? numeroInvalido(p.rotulo, p.percentual, 0)),
    () => (soma === SOMA_DOS_PESOS ? null : { codigo: 'pesos_nao_somam_100', soma }),
  );
}

function erroDasFaixasDaSaude({ faixas }: ConteudoDaSaude): Erro {
  if (faixas === undefined) return null;
  const coerentes =
    inteiroAte(faixas.verde, SOMA_DOS_PESOS) &&
    inteiroAte(faixas.amarelo, SOMA_DOS_PESOS) &&
    faixas.verde > faixas.amarelo;
  return coerentes ? null : { codigo: 'faixas_da_saude_invertidas' };
}

function erroDosParametrosDaSaude({ parametros }: ConteudoDaSaude): Erro {
  if (parametros === undefined) return null;
  const pontos = [parametros.alertaCritico, parametros.alertaDeAtencao, parametros.acaoVencida];
  const dias = [parametros.diasDeLancamentoEmDia, parametros.diasSemLancamentoZeramARotina];
  const invalidos = { codigo: 'parametros_da_saude_invalidos' } as const;
  if (pontos.some((valor) => !inteiroAte(valor, SOMA_DOS_PESOS))) return invalidos;
  if (dias.some((valor) => !inteiroAte(valor, DIAS_DO_ANO))) return invalidos;
  if (parametros.diasDeLancamentoEmDia >= parametros.diasSemLancamentoZeramARotina) return invalidos;
  return null;
}

function erroDaSaude(conteudo: ConteudoDaSaude): Erro {
  return primeiro(
    () => erroDosPesosDaSaude(conteudo),
    () => erroDasFaixasDaSaude(conteudo),
    () => erroDosParametrosDaSaude(conteudo),
  );
}

function erroDoRoteiro({ secoes }: ConteudoDoRoteiroDeVisita): Erro {
  const itens = secoes.flatMap((secao) => secao.itens);
  return primeiro(
    () => semItens(itens.length),
    () => idRepetido([...secoes.map(({ id }) => id), ...itens.map(({ id }) => id)]),
    () => cadaUm(secoes, (secao) => semTexto({ secao: secao.titulo })),
    () => cadaUm(itens, (item) => semTexto({ pergunta: item.pergunta, tipo: item.tipo })),
  );
}

export function caminhoDeTelaValido(tela: string): boolean {
  return tela.startsWith('/') && !/\s/u.test(tela);
}

function telaInvalida(telas: ReadonlyArray<string> | undefined): Erro {
  const invalida = (telas ?? []).find((tela) => !caminhoDeTelaValido(tela));
  return invalida === undefined ? null : { codigo: 'tela_invalida', tela: invalida };
}

function erroDosPops({ pops }: ConteudoDosPops): Erro {
  return primeiro(
    () => semItens(pops.length),
    () => idRepetido(pops.map(({ codigo }) => codigo)),
    () => cadaUm(pops, (pop) => semTexto({ codigo: pop.codigo, titulo: pop.titulo }) ?? semItens(pop.blocos.length)),
    () => cadaUm(pops, (pop) => cadaUm(pop.blocos, (bloco) => semTexto({ bloco: bloco.texto }))),
    () => cadaUm(pops, (pop) => telaInvalida(pop.telas)),
  );
}

function limiteIlegivel(id: string, limite: string): Erro {
  return limiteLegivelPeloMotor(id, limite) ? null : { codigo: 'limite_ilegivel_pelo_motor', id };
}

function erroDasLinhas<T extends { readonly id: string }>(
  itens: ReadonlyArray<T>,
  obrigatorios: (item: T) => Readonly<Record<string, string>>,
): Erro {
  return primeiro(
    () => semItens(itens.length),
    () => idRepetido(itens.map(({ id }) => id)),
    () => cadaUm(itens, (item) => semTexto(obrigatorios(item))),
  );
}

type ConteudoDeTabela = Extract<
  ConteudoDoPadraoDocumental,
  { tipo: 'modelos_sanitarios' | 'alertas' | 'recomendacoes' | 'trilha' }
>;

function erroDaTabela(conteudo: ConteudoDeTabela): Erro {
  switch (conteudo.tipo) {
    case 'modelos_sanitarios':
      return erroDasLinhas(conteudo.itens, ({ procedimento, publico, meses }) => ({ procedimento, publico, meses }));
    case 'alertas':
      return primeiro(
        () => erroDasLinhas(conteudo.itens, ({ alerta, limite, prazo }) => ({ alerta, limite, prazo })),
        () => cadaUm(conteudo.itens, ({ id, limite }) => limiteIlegivel(id, limite)),
      );
    case 'recomendacoes':
      return erroDasLinhas(conteudo.itens, ({ titulo, area, texto }) => ({ titulo, area, texto }));
    case 'trilha':
      return erroDasLinhas(conteudo.artigos, ({ titulo, trilha, publico }) => ({ titulo, trilha, publico }));
  }
}

const TIPOS_DE_TABELA = ['modelos_sanitarios', 'alertas', 'recomendacoes', 'trilha'] as const;

function ehTabela(conteudo: ConteudoDoPadraoDocumental): conteudo is ConteudoDeTabela {
  return TIPOS_DE_TABELA.some((tipo) => tipo === conteudo.tipo);
}

function erroDoConteudo(conteudo: ConteudoDoPadraoDocumental): Erro {
  if (ehTabela(conteudo)) return erroDaTabela(conteudo);
  switch (conteudo.tipo) {
    case 'fatores':
      return erroDosFatores(conteudo);
    case 'metas':
      return erroDasMetas(conteudo);
    case 'saude':
      return erroDaSaude(conteudo);
    case 'roteiro_visita':
      return erroDoRoteiro(conteudo);
    case 'pops':
      return erroDosPops(conteudo);
  }
}

export function validarPadraoDocumental(
  conteudo: ConteudoDoPadraoDocumental,
): Resultado<ConteudoDoPadraoDocumental, ErroDoPadraoDocumental> {
  const erro = erroDoConteudo(conteudo);
  return erro === null ? sucesso(conteudo) : falha(erro);
}

export function editarPadraoDocumental(
  documento: DocumentoDoPadraoDocumental | null,
  conteudo: ConteudoDoPadraoDocumental,
): DocumentoDoPadraoDocumental {
  return documento === null ? criarDocumentoVersionado(conteudo) : editarRascunho(documento, conteudo);
}

export function publicarPadraoDocumental(
  documento: DocumentoDoPadraoDocumental,
  dia: DiaDaFazenda,
): Resultado<DocumentoDoPadraoDocumental, ErroDePublicacao<ErroDoPadraoDocumental>> {
  return publicarRascunho(documento, {
    dia,
    versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DOS_PADROES_DOCUMENTAIS },
    validar: validarPadraoDocumental,
  });
}
