import { falha, montarRelatorio, sucesso } from '@central/dominio';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PortasDoRelatorio } from '../dados/portasDoRelatorio.ts';
import { desligarFotosDoNavegador, ligarFotosNoNavegador } from '../testes/navegadorComFotos.ts';
import { abrirRotina, acaoDeTeste, CONCLUIDA, fotoDeTeste, resposta, sairEVoltar } from '../testes/visitaDeTeste.ts';

const CAMINHO = '/visitas/visita-1/relatorio';
const FOTOS = [
  fotoDeTeste('problema'),
  fotoDeTeste('ok', { itemId: 'cocho' }),
  fotoDeTeste('painel', { tipoDoEvento: 'checkin', itemId: null }),
];
const RESUMO = 'Resumo para o cliente';
const RELATORIO_MUDOU = /^O relatório mudou depois que esta tela abriu\. Nada foi entregue/;

type Aberta = ReturnType<typeof abrirRotina>;

async function relatorioDe({ casosDeUso }: Aberta) {
  const lido = await casosDeUso.gestao.lerRelatorioDaVisita?.('visita-1');
  if (lido?.ok !== true || lido.valor === null) throw new Error('o relatório não abriu');
  return { ...lido.valor, montado: montarRelatorio({ ...lido.valor.fontes, hoje: '2026-12-02' }) };
}

async function escrever(value: string) {
  const campo = await screen.findByRole('textbox', { name: RESUMO });
  fireEvent.change(campo, { target: { value } });
  fireEvent.blur(campo);
}

function comChavesDiferentes(aberta: Aberta) {
  let ultima = 0;
  vi.spyOn(aberta.casosDeUso.gestao, 'novoId').mockImplementation(() => {
    ultima += 1;
    return `chave-${String(ultima)}`;
  });
  return aberta;
}

async function confirmar() {
  fireEvent.click(await screen.findByRole('button', { name: 'Entregar ao cliente' }));
  return within(await screen.findByRole('dialog'));
}

beforeEach(() => {
  window.localStorage.clear();
  ligarFotosNoNavegador();
});
afterEach(desligarFotosDoNavegador);

describe('SAA-267 · o relatório abre montado', () => {
  it('traz o que vimos na ordem, com medida, alvo e observação, e o que foi combinado', async () => {
    abrirRotina(CAMINHO, {
      gestao: {
        acoes: [
          acaoDeTeste({}),
          acaoDeTeste({ id: 'antes', titulo: 'Trocar a boia', origemId: 'visita-0', prazo: '2026-11-20' }),
        ],
      },
    });
    const vimos = within(await screen.findByRole('region', { name: 'O que vimos' }));
    const textos = vimos.getAllByRole('listitem').map(({ textContent }) => textContent);
    expect(textos[0]).toMatch(/Espaço de cocho.*Mediu 22,5 cm · Alvo: 30 cm ou mais.*Cocho curto.*Problema/);
    expect(textos[1]).toMatch(/Cocho limpo.*Ok/);
    const combinamos = screen.getByRole('region', { name: 'O que combinamos' });
    expect(combinamos.textContent).toMatch(/Aumentar o cocho.*João Gerente · até 20\/12\/2026/);
    expect(screen.getByRole('region', { name: 'Desde a última visita' }).textContent).toMatch(/Trocar a boia.*Vencida/);
    expect(screen.getByRole('textbox', { name: RESUMO })).toHaveProperty('value', 'Aguadas boas.');
    expect(document.body.textContent).not.toMatch(/rascunho por IA/);
  });

  it('sem ação combinada, diz isso', async () => {
    abrirRotina(CAMINHO);
    expect(await screen.findByText('Nenhuma ação combinada nesta visita.')).toBeTruthy();
  });

  it('sem visita anterior, diz o mesmo que o PDF', async () => {
    abrirRotina(CAMINHO);
    const desde = await screen.findByRole('region', { name: 'Desde a última visita' });
    expect(desde.textContent).toContain('Esta é a primeira visita. Nada combinado antes.');
  });

  it('com visita anterior que não foi entregue, não diz que é a primeira e mostra o que foi cumprido', async () => {
    const anterior = { ...CONCLUIDA, id: 'visita-0', dia: '2026-11-01', checkoutEm: '2026-11-01T19:00:00Z' };
    const visitas = [CONCLUIDA, anterior];
    const primeira = abrirRotina(CAMINHO, { gestao: { visitas } });
    const nome = 'Desde a última visita';
    expect((await screen.findByRole('region', { name: nome })).textContent).toContain(
      'Tudo o que foi combinado está cumprido.',
    );
    await act(() => primeira.roteador.navigate('/agenda'));
    const cumprida = acaoDeTeste({
      id: 'antes',
      titulo: 'Trocar a boia',
      origemId: 'visita-0',
      situacao: 'validada',
      validadaEm: '2026-11-20T10:00:00Z',
    });
    abrirRotina(CAMINHO, { gestao: { visitas, acoes: [cumprida] } });
    const desde = await screen.findByRole('region', { name: nome });
    expect(desde.textContent).toMatch(/Trocar a boia.*Cumprida/);
    expect(document.body.textContent).not.toMatch(/primeira visita/i);
  });

  it('a foto de Problema vem marcada, a de Ok não, e a do painel nunca aparece', async () => {
    const aberta = abrirRotina(CAMINHO, { relatorios: { fotos: FOTOS } });
    const doProblema = await screen.findByRole('checkbox', { name: /Vai no relatório: foto 1 de Espaço de cocho/ });
    const doOk = screen.getByRole('checkbox', { name: /foto 1 de Cocho limpo/ });
    expect([doProblema, doOk].map((caixa) => caixa.matches(':checked'))).toEqual([true, false]);
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(await screen.findAllByRole('img', { name: /^foto 1 de/ })).toHaveLength(2);
    fireEvent.click(doOk);
    fireEvent.click(doProblema);
    await waitFor(async () => {
      expect((await relatorioDe(aberta)).fontes.guardado?.fotos).toEqual([
        { fotoId: 'ok', vai: true },
        { fotoId: 'problema', vai: false },
      ]);
    });
    expect(await screen.findByText('Fica só na Máxima')).toBeTruthy();
  });

  it('avisa a foto que ainda está no celular', async () => {
    const roteiro = [resposta('espaco', { resposta: 'problema', quantidadeDeFotos: 3 })];
    abrirRotina(CAMINHO, { gestao: { visitas: [{ ...CONCLUIDA, roteiro }] }, relatorios: { fotos: FOTOS } });
    expect(
      await screen.findByText(
        '2 fotos ainda estão no celular. Abra a Central no celular, com internet, para elas subirem.',
      ),
    ).toBeTruthy();
  });
});

describe('SAA-267 · o resumo', () => {
  it('salva sozinho, diz a hora e pede texto quando fica vazio', async () => {
    const aberta = abrirRotina(CAMINHO);
    await escrever('Aumentar o cocho primeiro.');
    expect(await screen.findByText(/^Salvo às \d\d:\d\d$/)).toBeTruthy();
    expect((await relatorioDe(aberta)).fontes.guardado?.resumo).toBe('Aumentar o cocho primeiro.');
    await escrever('');
    expect(await screen.findByRole('button', { name: 'Escreva o resumo para entregar' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('sem sinal, avisa, e a página recarregada traz o texto de volta', async () => {
    const offline = vi.fn(() => Promise.resolve(falha({ codigo: 'sem_conexao' as const })));
    const primeira = abrirRotina(CAMINHO, { canal: { enviarRelatorioDaVisita: offline } });
    await escrever('Escrito sem sinal.');
    expect(await screen.findByText(/Não salvou\. Seu texto continua aqui\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    await act(() => primeira.roteador.navigate('/agenda'));
    const segunda = abrirRotina(CAMINHO);
    expect(await screen.findByRole('textbox', { name: RESUMO })).toHaveProperty('value', 'Escrito sem sinal.');
    await waitFor(async () => {
      expect((await relatorioDe(segunda)).fontes.guardado?.resumo).toBe('Escrito sem sinal.');
    });
  });

  it('se o resumo mudou em outro lugar, mostra os dois textos e não grava por cima', async () => {
    const aberta = abrirRotina(CAMINHO);
    await screen.findByRole('textbox', { name: RESUMO });
    await aberta.casosDeUso.gestao.enviarRelatorioDaVisita?.({
      chave: 'outra',
      id: 'visita-1',
      comando: { tipo: 'salvar_resumo', resumo: 'Texto da Ana.', lido: null },
    });
    await escrever('O meu texto.');
    expect(await screen.findByText(/^Este resumo mudou em outro lugar\./)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/outra pessoa/i);
    expect(screen.getByRole('region', { name: 'O texto desta tela' }).textContent).toContain('O meu texto.');
    expect(screen.getByRole('region', { name: 'O texto do outro lugar' }).textContent).toContain('Texto da Ana.');
    expect((await relatorioDe(aberta)).fontes.guardado?.resumo).toBe('Texto da Ana.');
    fireEvent.click(screen.getByRole('button', { name: 'Juntar os dois' }));
    await waitFor(async () => {
      expect((await relatorioDe(aberta)).fontes.guardado?.resumo).toBe('Texto da Ana.\nO meu texto.');
    });
  });
});

describe('SAA-267 · resumo acima do limite', () => {
  it('diz quanto falta encurtar, não envia, não deixa entregar e salva quando cabe', async () => {
    const aberta = abrirRotina(CAMINHO);
    const enviar = vi.spyOn(aberta.casosDeUso.gestao, 'enviarRelatorioDaVisita');
    await escrever('a'.repeat(8012));
    expect(await screen.findByText('Passou 12 letras do limite de 8.000. Encurte para salvar.')).toBeTruthy();
    expect(screen.queryByText(/Não salvou/)).toBeNull();
    expect(screen.getByRole('textbox', { name: RESUMO }).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('button', { name: 'Encurte o resumo para entregar' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Ver como o cliente recebe' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Encurte o resumo/);
    expect(enviar).not.toHaveBeenCalled();
    await escrever('a'.repeat(8000));
    expect(await screen.findByText(/^Salvo às/)).toBeTruthy();
    expect((await relatorioDe(aberta)).fontes.guardado?.resumo).toHaveLength(8000);
  });
});

describe('SAA-267 · prévia e entrega', () => {
  it('a prévia abre na tela, com as fotos reduzidas, e não grava entrega', async () => {
    const guardarFotoDoRelatorio = vi.fn(() => Promise.resolve(sucesso(null)));
    const aberta = abrirRotina(CAMINHO, { relatorios: { fotos: FOTOS }, canal: { guardarFotoDoRelatorio } });
    fireEvent.click(await screen.findByRole('button', { name: 'Ver como o cliente recebe' }));
    expect((await screen.findByTitle('Prévia do relatório')).getAttribute('src')).toMatch(/^blob:/);
    expect(guardarFotoDoRelatorio).toHaveBeenCalledTimes(1);
    expect(guardarFotoDoRelatorio).toHaveBeenCalledWith(expect.objectContaining({ fotoId: 'problema', largura: 1200 }));
    expect((await relatorioDe(aberta)).entregas).toEqual([]);
  });

  it('a confirmação conta fotos e ações, avisa o resumo sem revisão, e a entrega aparece com a versão', async () => {
    const aberta = abrirRotina(CAMINHO, { gestao: { acoes: [acaoDeTeste({})] }, relatorios: { fotos: FOTOS } });
    expect(await screen.findByText('Vence em 6 dias')).toBeTruthy();
    const janela = await confirmar();
    expect(janela.getByRole('heading', { name: 'Entregar o relatório da Fazenda Exemplo?' })).toBeTruthy();
    expect(
      janela.getByText('O cliente passa a ver o PDF com 1 foto e 1 ação. Depois de entregue, esta versão não muda.'),
    ).toBeTruthy();
    expect(janela.getByText('O resumo ainda é o texto das suas observações. Confira antes de entregar.')).toBeTruthy();
    expect((await relatorioDe(aberta)).entregas).toEqual([]);
    fireEvent.click(janela.getByRole('button', { name: 'Entregar ao cliente' }));
    expect(await screen.findByText('Entregue em 02/12 às 11:00 · versão 1')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Entregar/ })).toBeNull();
    expect((await relatorioDe(aberta)).entregas).toHaveLength(1);
  });

  it('entrega sem resposta mantém a mesma chave na nova tentativa e não diz que nada foi feito', async () => {
    const entregarRelatorioDaVisita = vi.fn<PortasDoRelatorio['entregarRelatorioDaVisita']>(() =>
      Promise.resolve(falha({ codigo: 'sem_conexao' })),
    );
    comChavesDiferentes(abrirRotina(CAMINHO, { canal: { entregarRelatorioDaVisita } }));
    for (const vez of [1, 2]) {
      const janela = await confirmar();
      fireEvent.click(janela.getByRole('button', { name: 'Entregar ao cliente' }));
      expect(await screen.findByText(/O servidor não confirmou a entrega/)).toBeTruthy();
      expect(entregarRelatorioDaVisita).toHaveBeenCalledTimes(vez);
    }
    expect(new Set(entregarRelatorioDaVisita.mock.calls.map(([{ entregaId }]) => entregaId)).size).toBe(1);
  });

  it('se a entrega valeu e só a resposta se perdeu, mostra a versão 1, e a versão 2 sai de verdade', async () => {
    const { gestao } = comChavesDiferentes(abrirRotina(CAMINHO)).casosDeUso;
    const entregar = gestao.entregarRelatorioDaVisita;
    if (entregar === undefined) throw new Error('a gestão não entrega relatório');
    const espia = vi.spyOn(gestao, 'entregarRelatorioDaVisita').mockImplementationOnce(async (pedido) => {
      await entregar(pedido);
      return falha({ codigo: 'sem_conexao' });
    });
    fireEvent.click((await confirmar()).getByRole('button', { name: 'Entregar ao cliente' }));
    await screen.findByText(/O servidor não confirmou a entrega/);
    fireEvent.click(screen.getByRole('button', { name: 'Entregar ao cliente' }));
    expect(await screen.findByText(/· versão 1$/)).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByText(/não confirmou a entrega/)).toBeNull();
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    await escrever('Texto da segunda versão.');
    await screen.findByText(/^Salvo às/);
    fireEvent.click(await screen.findByRole('button', { name: 'Entregar versão 2' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Entregar versão 2' }));
    expect(await screen.findByText(/· versão 2$/)).toBeTruthy();
    expect(new Set(espia.mock.calls.map(([{ entregaId }]) => entregaId)).size).toBe(2);
  });

  it('conteúdo mudado depois da resposta perdida é outra entrega, com outra chave', async () => {
    const entregarRelatorioDaVisita = vi.fn<PortasDoRelatorio['entregarRelatorioDaVisita']>(() =>
      Promise.resolve(falha({ codigo: 'sem_conexao' })),
    );
    comChavesDiferentes(abrirRotina(CAMINHO, { canal: { entregarRelatorioDaVisita } }));
    fireEvent.click((await confirmar()).getByRole('button', { name: 'Entregar ao cliente' }));
    await screen.findByText(/O servidor não confirmou a entrega/);
    await escrever('Texto mudado.');
    await screen.findByText(/^Salvo às/);
    fireEvent.click((await confirmar()).getByRole('button', { name: 'Entregar ao cliente' }));
    await waitFor(() => {
      expect(entregarRelatorioDaVisita).toHaveBeenCalledTimes(2);
    });
    expect(new Set(entregarRelatorioDaVisita.mock.calls.map(([{ entregaId }]) => entregaId)).size).toBe(2);
  });

  it('PDF acima do tamanho permitido pede para desmarcar fotos', async () => {
    const entregarRelatorioDaVisita = () =>
      Promise.resolve(falha({ codigo: 'recusado' as const, motivo: 'relatorio_grande_demais' }));
    abrirRotina(CAMINHO, { canal: { entregarRelatorioDaVisita } });
    fireEvent.click((await confirmar()).getByRole('button', { name: 'Entregar ao cliente' }));
    expect(await screen.findByText('O PDF passou do tamanho permitido. Desmarque algumas fotos.')).toBeTruthy();
  });

  it('a prévia de um relatório já entregue diz qual versão o cliente vê', async () => {
    abrirRotina(CAMINHO);
    const verPrevia = async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Ver como o cliente recebe' }));
      return within(await screen.findByRole('dialog', { name: 'Como o cliente recebe' }));
    };
    const antes = await verPrevia();
    expect(antes.getByText('Prévia. Nada foi entregue ainda.')).toBeTruthy();
    fireEvent.click(antes.getByRole('button', { name: /Fechar/ }));
    fireEvent.click((await confirmar()).getByRole('button', { name: 'Entregar ao cliente' }));
    await screen.findByText(/· versão 1$/);
    expect((await verPrevia()).getByText('Prévia. O cliente ainda vê a versão 1.')).toBeTruthy();
    expect(screen.queryByText(/Nada foi entregue/)).toBeNull();
  });

  it.each([
    ['foto_invalida', /não serve para o relatório\. Desmarque esta foto ou tire outra/],
    ['foto_grande_demais', /grande demais, mesmo reduzida\. Desmarque esta foto/],
    ['dimensao_nao_confere', /não ficou no tamanho do relatório\. Atualize a página/],
  ])('foto recusada por %s avisa na própria foto o que fazer', async (motivo, texto) => {
    const guardarFotoDoRelatorio = () => Promise.resolve(falha({ codigo: 'recusado' as const, motivo }));
    abrirRotina(CAMINHO, { relatorios: { fotos: FOTOS }, canal: { guardarFotoDoRelatorio } });
    await confirmar();
    const aviso = await screen.findByText(texto);
    const cartao = aviso.closest('li');
    if (cartao === null) throw new Error('o aviso saiu da foto');
    fireEvent.click(within(cartao).getByRole('checkbox', { hidden: true }));
    await waitFor(() => {
      expect(screen.queryByText(texto)).toBeNull();
    });
  });

  it('outra entrega ao mesmo tempo mostra a versão que valeu e pede para conferir', async () => {
    const entregarRelatorioDaVisita = vi.fn<PortasDoRelatorio['entregarRelatorioDaVisita']>(() =>
      Promise.resolve(falha({ codigo: 'registro_desatualizado' })),
    );
    abrirRotina(CAMINHO, { canal: { entregarRelatorioDaVisita } });
    fireEvent.click((await confirmar()).getByRole('button', { name: 'Entregar ao cliente' }));
    expect(await screen.findByText(/^Outra entrega desta visita foi feita ao mesmo tempo\. Confira/)).toBeTruthy();
    expect(screen.queryByText(/não confirmou a entrega/)).toBeNull();
  });

  it('dado que chega depois da entrega não apaga o resumo e oferece a versão 2', async () => {
    const aberta = abrirRotina(CAMINHO);
    await escrever('Aumentar o cocho primeiro.');
    await screen.findByText(/^Salvo às/);
    const janela = await confirmar();
    expect(janela.queryByText(/O resumo ainda é o texto/)).toBeNull();
    fireEvent.click(janela.getByRole('button', { name: 'Entregar ao cliente' }));
    await screen.findByText(/· versão 1$/);
    const { gestao } = aberta.casosDeUso;
    await gestao.enviarVisita({
      chave: 'depois',
      id: 'visita-1',
      comando: { tipo: 'salvar_relatorio', relatorio: 'Aguadas boas.\nCerca caída.' },
    });
    await sairEVoltar(aberta, CAMINHO);
    expect(
      await screen.findByText('Chegaram dados do celular depois da entrega. O cliente ainda vê a versão 1.'),
    ).toBeTruthy();
    expect(screen.getByRole('textbox', { name: RESUMO })).toHaveProperty('value', 'Aumentar o cocho primeiro.');
    expect(screen.getByText('Observações da visita fora do resumo')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Entregar versão 2' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Entregar versão 2' }));
    expect(await screen.findByText(/· versão 2$/)).toBeTruthy();
    const { entregas } = await relatorioDe(aberta);
    expect(entregas.map(({ versao }) => versao)).toEqual([2, 1]);
  });
});

describe('SAA-267 · só vai ao cliente o que a pessoa conferiu na tela', () => {
  it('dado que chega com a confirmação aberta não vai sem conferir de novo', async () => {
    const aberta = abrirRotina(CAMINHO);
    await escrever('Aumentar o cocho primeiro.');
    await screen.findByText(/^Salvo às/);
    const janela = await confirmar();
    await aberta.casosDeUso.gestao.enviarVisita({
      chave: 'durante',
      id: 'visita-1',
      comando: { tipo: 'salvar_relatorio', relatorio: 'Aguadas boas.\nCerca caída.' },
    });
    fireEvent.click(janela.getByRole('button', { name: 'Entregar ao cliente' }));
    expect(await screen.findByText(RELATORIO_MUDOU)).toBeTruthy();
    expect((await relatorioDe(aberta)).entregas).toEqual([]);
    expect(screen.getByText('Observações da visita fora do resumo')).toBeTruthy();
    fireEvent.click((await confirmar()).getByRole('button', { name: 'Entregar ao cliente' }));
    expect(await screen.findByText(/· versão 1$/)).toBeTruthy();
  });

  it.each([
    {
      nome: 'observação nova',
      mudar: ({ casosDeUso }: Aberta) =>
        casosDeUso.gestao.enviarVisita({
          chave: 'antes',
          id: 'visita-1',
          comando: { tipo: 'salvar_relatorio', relatorio: 'Aguadas boas.\nCerca caída.' },
        }),
    },
    {
      nome: 'resumo escrito por outra pessoa',
      mudar: ({ casosDeUso }: Aberta) =>
        casosDeUso.gestao.enviarRelatorioDaVisita?.({
          chave: 'antes',
          id: 'visita-1',
          comando: { tipo: 'salvar_resumo', resumo: 'Texto da Ana.', lido: null },
        }),
    },
  ])('$nome que chega com a página aberta avisa antes de abrir a confirmação', async ({ mudar }) => {
    const aberta = abrirRotina(CAMINHO);
    const entregar = await screen.findByRole('button', { name: 'Entregar ao cliente' });
    expect((await mudar(aberta))?.ok).toBe(true);
    fireEvent.click(entregar);
    expect(await screen.findByText(RELATORIO_MUDOU)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click((await confirmar()).getByRole('button', { name: 'Entregar ao cliente' }));
    expect(await screen.findByText(/· versão 1$/)).toBeTruthy();
  });

  it('foto que chega com a página aberta avisa antes de abrir a confirmação', async () => {
    const fotos = [fotoDeTeste('problema')];
    abrirRotina(CAMINHO, { relatorios: { fotos } });
    const entregar = await screen.findByRole('button', { name: 'Entregar ao cliente' });
    fotos.push(fotoDeTeste('nova'));
    fireEvent.click(entregar);
    expect(await screen.findByText(RELATORIO_MUDOU)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await screen.findAllByRole('checkbox', { name: /^Vai no relatório: foto/ })).toHaveLength(2);
    expect((await confirmar()).getByText(/PDF com 2 fotos/)).toBeTruthy();
  });

  it('o texto e a foto que a própria pessoa acabou de mudar não pedem nova conferência', async () => {
    abrirRotina(CAMINHO, { relatorios: { fotos: FOTOS } });
    fireEvent.click(await screen.findByRole('checkbox', { name: /foto 1 de Cocho limpo/ }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Entregar ao cliente' })).toHaveProperty('disabled', false);
    });
    fireEvent.change(screen.getByRole('textbox', { name: RESUMO }), { target: { value: 'Escrito agora. ' } });
    expect((await confirmar()).getByText(/PDF com 2 fotos/)).toBeTruthy();
    expect(screen.queryByText(RELATORIO_MUDOU)).toBeNull();
  });
});

describe('SAA-267 · quem escreve e quem entrega', () => {
  it('o secundário que fez a visita escreve e vê a prévia, mas não entrega', async () => {
    const aberta = abrirRotina(CAMINHO, { papel: 'consultor_secundario' });
    await escrever('Escrito pela secundária.');
    await waitFor(async () => {
      expect((await relatorioDe(aberta)).fontes.guardado?.resumo).toBe('Escrito pela secundária.');
    });
    expect(await screen.findByText('Quem entrega é o consultor responsável: Ana Prado.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Entregar ao cliente' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Ver como o cliente recebe' })).toBeTruthy();
  });

  it('o responsável escreve o relatório da visita que outra pessoa fez', async () => {
    const aberta = abrirRotina(CAMINHO, { gestao: { visitas: [{ ...CONCLUIDA, consultorId: 'outra' }] } });
    await escrever('Revisto pelo responsável.');
    await waitFor(async () => {
      expect((await relatorioDe(aberta)).fontes.guardado?.resumo).toBe('Revisto pelo responsável.');
    });
    expect(screen.getByRole('button', { name: 'Entregar ao cliente' })).toBeTruthy();
  });

  it('o secundário que não fez a visita só lê', async () => {
    abrirRotina(CAMINHO, {
      papel: 'consultor_secundario',
      gestao: { visitas: [{ ...CONCLUIDA, consultorId: 'outra' }] },
      relatorios: { fotos: FOTOS },
    });
    expect(await screen.findByText('Aguadas boas.')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: RESUMO })).toBeNull();
    expect(screen.getAllByRole('checkbox').every((caixa) => caixa.matches(':disabled'))).toBe(true);
  });
});
