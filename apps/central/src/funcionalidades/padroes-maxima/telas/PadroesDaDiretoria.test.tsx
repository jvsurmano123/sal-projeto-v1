import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  criarPadroesDocumentaisEmMemoria,
  criarRelogioEmMemoria,
  padroesDocumentaisNaVersao1,
} from '@central/aplicacao/testes';
import {
  limitesDoPadraoDeAlertas,
  padraoDaSaudeDeConteudo,
  versaoVigente,
  type TipoDePadraoDocumental,
} from '@central/dominio';
import { abrirComoPapel, AGORA_DE_TESTE, CENTRAL_COMPLETA, CONSULTOR_DE_TESTE } from '../../../app/cenarioDeTeste';

const TELAS_LIBERADAS = [
  ['/padroes/modelos-sanitarios', 'Modelos sanitários'],
  ['/padroes/alertas', 'Alertas e prazos'],
  ['/padroes/saude', 'Nota de saúde e tempos padrão'],
  ['/padroes/roteiro-de-visita', 'Roteiro de visita'],
] as const;

const FAIXAS_DA_V2 = { verde: 70, amarelo: 40 };
const DESCONTOS_DA_V2 = {
  alertaCritico: 20,
  alertaDeAtencao: 8,
  diasDeLancamentoEmDia: 2,
  diasSemLancamentoZeramARotina: 15,
  acaoVencida: 20,
};

const ALERTAS_DA_V3 = [
  { id: 'renovacao', alerta: 'Renovação de contrato próxima', limite: 'faltam 90 dias' },
  { id: 'visita-fora-da-frequencia', alerta: 'Visita fora da frequência', limite: 'tolerância de 7 dias' },
  { id: 'entrega-relatorio-da-visita', alerta: 'Relatório da visita atrasado', limite: '7 dias depois da visita' },
  { id: 'entrega-fechamento', alerta: 'Fechamento do mês atrasado', limite: 'até o dia 10 do mês seguinte' },
  { id: 'entrega-pan', alerta: 'PAN do ano atrasado', limite: 'até o dia 15 de janeiro do ano' },
].map((item) => ({ ...item, gravidade: 'warning' as const, prazo: 'até resolver' }));

type Iniciais = ReturnType<typeof padroesDocumentaisNaVersao1>;
type Documento = NonNullable<Iniciais['saude']>;
type Conteudo = Documento['versoes'][number]['conteudo'];

function trocarConteudo(documento: Documento | undefined, trocar: (conteudo: Conteudo) => Conteudo) {
  return documento === undefined
    ? undefined
    : { ...documento, versoes: documento.versoes.map((versao) => ({ ...versao, conteudo: trocar(versao.conteudo) })) };
}

function comoNoBanco(): Iniciais {
  const iniciais = padroesDocumentaisNaVersao1();
  const saude = trocarConteudo(iniciais.saude, (conteudo) =>
    conteudo.tipo === 'saude' ? { ...conteudo, faixas: FAIXAS_DA_V2, parametros: DESCONTOS_DA_V2 } : conteudo,
  );
  const alertas = trocarConteudo(iniciais.alertas, (conteudo) =>
    conteudo.tipo === 'alertas' ? { ...conteudo, itens: [...conteudo.itens, ...ALERTAS_DA_V3] } : conteudo,
  );
  return { ...iniciais, ...(saude === undefined ? {} : { saude }), ...(alertas === undefined ? {} : { alertas }) };
}

function abrirComDiretoria(caminho: string, iniciais = comoNoBanco()) {
  const padroesDocumentais = criarPadroesDocumentaisEmMemoria({
    autor: { id: CONSULTOR_DE_TESTE.usuarioId, vinculos: [], equipeMaxima: ['diretoria_tecnica'] },
    relogio: criarRelogioEmMemoria(AGORA_DE_TESTE),
    iniciais,
  });
  abrirComoPapel('diretoria_tecnica', caminho, { flags: CENTRAL_COMPLETA, padroesDocumentais });
  return padroesDocumentais;
}

async function criarRascunho(caminho: string) {
  const padroes = abrirComDiretoria(caminho);
  fireEvent.click(await screen.findByRole('button', { name: 'Criar rascunho v2' }));
  return padroes;
}

function vigente(padroes: ReturnType<typeof abrirComDiretoria>, tipo: TipoDePadraoDocumental) {
  const documento = padroes.documento(tipo);
  return documento === undefined ? undefined : versaoVigente(documento);
}

describe('Lote 4 · T-605, T-607, T-608 e T-609 abrem o editor porque já têm leitor (E6, D2, D3, E1)', () => {
  it.each(TELAS_LIBERADAS)('%s mostra a v1 publicada de "%s" sem "Indisponível"', async (caminho, titulo) => {
    abrirComDiretoria(caminho);
    expect(await screen.findByRole('heading', { name: titulo })).toBeTruthy();
    expect(screen.getByText('Publicado v1')).toBeTruthy();
    expect(screen.queryByText('Indisponível')).toBeNull();
    expect(screen.getByRole('button', { name: 'Criar rascunho v2' })).toBeTruthy();
  });

  it('T-605 · editar o procedimento e publicar grava a v2 que o calendário sanitário lê', async () => {
    const padroes = await criarRascunho('/padroes/modelos-sanitarios');
    fireEvent.change(screen.getByLabelText('Vacina / procedimento · Raiva'), { target: { value: 'Raiva (reforço)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
    expect(await screen.findByText('Versão publicada.')).toBeTruthy();
    const publicada = vigente(padroes, 'modelos_sanitarios');
    expect(publicada?.numero).toBe(2);
    expect(JSON.stringify(publicada?.conteudo)).toContain('Raiva (reforço)');
  });

  it('T-607 · o novo limite de mortalidade publicado é o que o motor de alertas lê', async () => {
    const padroes = await criarRascunho('/padroes/alertas');
    fireEvent.change(screen.getByLabelText('Limite · Mortalidade acima da meta'), {
      target: { value: '> 3 % ao ano (12 meses)' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
    expect(await screen.findByText('Versão publicada.')).toBeTruthy();
    expect(limitesDoPadraoDeAlertas(vigente(padroes, 'alertas')?.conteudo)?.mortalidade).toEqual({
      percentual: 3,
      janelaDias: 365,
    });
  });

  it('T-607 · limite que o motor não lê bloqueia a publicação e mantém a v1', async () => {
    const padroes = await criarRascunho('/padroes/alertas');
    fireEvent.change(screen.getByLabelText('Limite · Estoque acaba antes da compra'), {
      target: { value: 'quando acabar' },
    });
    expect(screen.getByText(/o limite de estoque/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publicar v2' }).hasAttribute('disabled')).toBe(true);
    expect(vigente(padroes, 'alertas')?.numero).toBe(1);
  });

  it('T-608 · pesos que não somam 100% bloqueiam a publicação', async () => {
    await criarRascunho('/padroes/saude');
    fireEvent.change(screen.getByLabelText(/^Peso de Rotina/), { target: { value: '20' } });
    expect(screen.getByText(/Soma 105%/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publicar v2' }).hasAttribute('disabled')).toBe(true);
  });

  it('T-608 · versão sem faixas nem descontos diz que o motor usa os valores iniciais', async () => {
    abrirComDiretoria('/padroes/saude', padroesDocumentaisNaVersao1());
    fireEvent.click(await screen.findByRole('button', { name: 'Criar rascunho v2' }));
    expect(screen.getByText(/não define as faixas: o motor usa os valores iniciais/)).toBeTruthy();
    expect(screen.getByText(/não define os descontos: o motor usa os valores iniciais/)).toBeTruthy();
  });

  it('T-608 · verde abaixo do amarelo bloqueia a publicação', async () => {
    await criarRascunho('/padroes/saude');
    fireEvent.change(screen.getByLabelText('Nota mínima para verde'), { target: { value: '30' } });
    expect(screen.getByText(/as faixas da saúde fora de ordem/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publicar v2' }).hasAttribute('disabled')).toBe(true);
  });

  it('T-608 · desconto fracionário, que o servidor recusa, bloqueia a publicação', async () => {
    await criarRascunho('/padroes/saude');
    fireEvent.change(screen.getByLabelText('Pontos tirados por alerta crítico'), { target: { value: '2,5' } });
    expect(screen.getByText(/os parâmetros da saúde fora de ordem/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publicar v2' }).hasAttribute('disabled')).toBe(true);
  });

  it('T-608 · a faixa verde publicada é a que o motor da nota de saúde lê', async () => {
    const padroes = await criarRascunho('/padroes/saude');
    const faixas = within(screen.getByRole('list', { name: 'Faixas da nota de saúde' }));
    fireEvent.change(faixas.getByLabelText('Nota mínima para verde'), { target: { value: '75' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
    expect(await screen.findByText('Versão publicada.')).toBeTruthy();
    expect(padraoDaSaudeDeConteudo(vigente(padroes, 'saude')?.conteudo)?.faixas).toEqual({ verde: 75, amarelo: 40 });
  });

  it('T-609 · a pergunta editada é publicada na v2 do roteiro', async () => {
    const padroes = await criarRascunho('/padroes/roteiro-de-visita');
    fireEvent.change(screen.getByLabelText('Pergunta'), { target: { value: 'Cocho limpo, sem sobra' } });
    expect(screen.getByText(/1 alteração/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
    await waitFor(() => {
      expect(JSON.stringify(vigente(padroes, 'roteiro_visita')?.conteudo)).toContain('Cocho limpo, sem sobra');
    });
  });

  it('D-046 · o caso de uso recusa publicar alertas de quem não é da diretoria técnica', async () => {
    const padroesDocumentais = criarPadroesDocumentaisEmMemoria({
      autor: { id: CONSULTOR_DE_TESTE.usuarioId, vinculos: [], equipeMaxima: ['consultor'] },
      relogio: criarRelogioEmMemoria(AGORA_DE_TESTE),
      iniciais: comoNoBanco(),
    });
    abrirComoPapel('diretoria_tecnica', '/padroes/alertas', { flags: CENTRAL_COMPLETA, padroesDocumentais });
    fireEvent.click(await screen.findByRole('button', { name: 'Criar rascunho v2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
    expect(await screen.findByText(/Só a diretoria técnica edita e publica/)).toBeTruthy();
    expect(padroesDocumentais.documento('alertas')?.versoes).toHaveLength(1);
  });
});
