import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { sucesso, type ComandoDaDespesa } from '@central/dominio';
import { describe, expect, it, vi } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { consultorDeExemplo } from '../../../app/composicaoDeExemplo';
import type { ConsultorReal } from '../portas.ts';
import type { DespesasDoMes, LancamentoDeDespesa } from '../tipos.ts';

vi.mock('../../campo/componentes/fotoDoCelular.ts', () => ({
  comprimirParaJpeg: () => Promise.resolve('UkVDSUJP'),
}));

configure({ asyncUtilTimeout: 5_000 });

const RECUSADA_SEM_NOTA: LancamentoDeDespesa = {
  id: 'd3',
  dia: '24/11',
  diaIso: '2026-11-24',
  visitaId: null,
  visita: 'Sem visita',
  tipo: 'Hospedagem',
  categoria: 'hospedagem',
  detalhe: 'Hotel',
  km: 0,
  fotos: 0,
  valor: 210,
  situacao: 'recusada',
  motivo: 'Anexe a nota fiscal do hotel.',
  fotoRef: null,
  semComprovante: true,
  motivoSemComprovante: 'O hotel não emitiu nota.',
  repassar: true,
  valorPorKm: null,
  motivoDoAjuste: null,
  partes: [],
};

const RECUSADA_COM_RECIBO: LancamentoDeDespesa = {
  ...RECUSADA_SEM_NOTA,
  id: 'd7',
  dia: '20/11',
  diaIso: '2026-11-20',
  tipo: 'Pedágio',
  categoria: 'pedagio',
  detalhe: 'BR-158',
  fotos: 1,
  valor: 23.4,
  motivo: 'O valor não bate com o recibo.',
  fotoRef: 'despesa/d7/recibo.jpg',
  semComprovante: false,
  motivoSemComprovante: null,
};

const APROVADA: LancamentoDeDespesa = {
  ...RECUSADA_COM_RECIBO,
  id: 'd8',
  situacao: 'aprovada',
  motivo: null,
};

const MES_ENVIADO: DespesasDoMes = {
  origem: 'banco',
  mes: 'novembro 2026',
  mesIso: '2026-11-01',
  hoje: '2026-11-30',
  envio: { situacao: 'enviado', enviadoEm: '2026-11-30T12:00:00Z' },
  valorPorKm: 1.1,
  visitas: [],
  clientes: [],
  lancamentos: [RECUSADA_SEM_NOTA, RECUSADA_COM_RECIBO, APROVADA],
  totais: { km: 0, valor: 23.4, semComprovante: 0, repassado: 23.4, absorvido: 0, aprovado: 23.4 },
};

type Enviado = { readonly id: string; readonly comando: ComandoDaDespesa };

function abrirComRegistro() {
  const enviados: Enviado[] = [];
  const anexos: string[] = [];
  const consultor: ConsultorReal = {
    leitores: { ...consultorDeExemplo.leitores, lerDespesas: () => Promise.resolve(sucesso(MES_ENVIADO)) },
    comandos: {
      ...consultorDeExemplo.comandos,
      enviarAnexoDaDespesa: (anexo) => {
        anexos.push(anexo.despesaId);
        return Promise.resolve(sucesso({ caminho: `despesa/${anexo.despesaId}/nova.jpg`, repeticao: 'primeira_vez' }));
      },
      enviarDespesa: (pedido) => {
        enviados.push({ id: pedido.id, comando: pedido.comando });
        return Promise.resolve(sucesso(null));
      },
    },
  };
  abrirComoPapel('consultor', '/despesas', { flags: CENTRAL_COMPLETA, consultor });
  return { enviados, anexos };
}

async function corrigir(lancamento: LancamentoDeDespesa) {
  const nome = `Corrigir e reenviar ${lancamento.tipo} de ${lancamento.dia}`;
  fireEvent.click(await screen.findByRole('button', { name: nome }));
  return screen.getByRole('dialog');
}

describe('T-108 · corrigir e reenviar a despesa recusada', () => {
  it('só a recusada ganha o botão, e ele funciona com o mês enviado e travado', async () => {
    abrirComRegistro();
    expect(await screen.findAllByRole('button', { name: /^Corrigir e reenviar/ })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Lançar despesa' }).hasAttribute('disabled')).toBe(true);
    expect((await corrigir(RECUSADA_SEM_NOTA)).textContent).toContain('Anexe a nota fiscal do hotel.');
  });

  it('a gaveta abre preenchida e o comando sai como corrigir com o id da despesa recusada', async () => {
    const { enviados, anexos } = abrirComRegistro();
    const dialogo = await corrigir(RECUSADA_SEM_NOTA);
    expect(within(dialogo).getByLabelText('Tipo')).toHaveProperty('value', 'Hospedagem');
    expect(within(dialogo).getByLabelText('Dia (dd/mm)')).toHaveProperty('value', '24/11');
    expect(within(dialogo).getByLabelText('Valor (R$)')).toHaveProperty('value', '210,00');
    expect(within(dialogo).getByLabelText('Detalhe')).toHaveProperty('value', 'Hotel');
    expect(within(dialogo).getByRole('checkbox', { name: 'Sem comprovante' })).toHaveProperty('checked', true);
    expect(within(dialogo).getByLabelText('Por que não há comprovante')).toHaveProperty(
      'value',
      'O hotel não emitiu nota.',
    );
    fireEvent.change(within(dialogo).getByLabelText('Valor (R$)'), { target: { value: '190' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Reenviar para aprovação' }));
    await waitFor(() => {
      expect(enviados).toHaveLength(1);
    });
    expect(anexos).toEqual([]);
    expect(enviados[0]?.id).toBe('d3');
    expect(enviados[0]?.comando).toMatchObject({
      tipo: 'corrigir',
      despesa: {
        id: 'd3',
        dia: '2026-11-24',
        categoria: 'hospedagem',
        valor: 190,
        detalhe: 'Hotel',
        fotoRef: null,
        semComprovante: true,
        motivoSemComprovante: 'O hotel não emitiu nota.',
        repassar: true,
      },
    });
    expect(await screen.findByText('Reenviada para aprovação.')).toBeTruthy();
  });

  it('sem trocar a foto, mantém o recibo guardado e não sobe outra', async () => {
    const { enviados, anexos } = abrirComRegistro();
    const dialogo = await corrigir(RECUSADA_COM_RECIBO);
    expect(within(dialogo).getByText('Recibo já anexado. Tire outra foto só se quiser trocar.')).toBeTruthy();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Reenviar para aprovação' }));
    await waitFor(() => {
      expect(enviados).toHaveLength(1);
    });
    expect(anexos).toEqual([]);
    expect(enviados[0]?.comando).toMatchObject({
      tipo: 'corrigir',
      despesa: { id: 'd7', fotoRef: 'despesa/d7/recibo.jpg', semComprovante: false, valor: 23.4 },
    });
  });

  it('com foto nova, sobe a foto antes e reenvia com o caminho novo', async () => {
    const { enviados, anexos } = abrirComRegistro();
    const dialogo = await corrigir(RECUSADA_COM_RECIBO);
    const arquivo = dialogo.querySelector('input[type="file"]');
    if (arquivo === null) throw new Error('faltou o campo da foto do recibo');
    fireEvent.change(arquivo, { target: { files: [new File(['recibo'], 'recibo.jpg', { type: 'image/jpeg' })] } });
    expect(await within(dialogo).findByAltText('Foto do lançamento')).toBeTruthy();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Reenviar para aprovação' }));
    await waitFor(() => {
      expect(enviados).toHaveLength(1);
    });
    expect(anexos).toEqual(['d7']);
    expect(enviados[0]?.comando).toMatchObject({ tipo: 'corrigir', despesa: { fotoRef: 'despesa/d7/nova.jpg' } });
  });
});
