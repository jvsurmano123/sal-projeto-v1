import type { AnexoGuardadoNaResposta, DocumentoDeDespesasGerado } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { gerarPdfDasDespesas, sha256De, type LinhaDoDocumentoDeDespesas } from './adaptadores/pdfDasDespesas.ts';

const BUCKET_DOS_ANEXOS = 'anexos';
const BUCKET_DOS_DOCUMENTOS = 'despesa-documentos';
const TIPO_DO_JPEG = 'image/jpeg';
const TIPO_DO_PDF = 'application/pdf';
const MAXIMO_DE_BYTES_DO_ANEXO = 2_097_152;
const MARCADOR_DO_JPEG = [0xff, 0xd8, 0xff];
const JA_EXISTE = '409';
const LINHA_JA_EXISTE = '23505';

export type FalhaDasDespesas = { readonly codigo: string };

export type DespesasDoServidor = {
  readonly cliente: ClienteDoServidor;
  readonly guardarAnexo: (entrada: {
    readonly usuarioId: string;
    readonly anexoId: string;
    readonly donoTipo: 'despesa' | 'chamado';
    readonly donoId: string;
    readonly jpeg: Uint8Array;
  }) => Promise<Resultado<AnexoGuardadoNaResposta, FalhaDasDespesas>>;
  readonly enviarMes: (entrada: {
    readonly usuarioId: string;
    readonly chave: string;
    readonly competencia: string;
  }) => Promise<Resultado<{ readonly mes: string }, FalhaDasDespesas>>;
  readonly decidir: (entrada: {
    readonly usuarioId: string;
    readonly chave: string;
    readonly despesaId: string;
    readonly decisao: 'aprovada' | 'recusada';
    readonly motivo: string | null;
  }) => Promise<Resultado<{ readonly id: string }, FalhaDasDespesas>>;
  readonly gerarReembolso: (entrada: {
    readonly usuarioId: string;
    readonly competencia: string;
  }) => Promise<Resultado<DocumentoDeDespesasGerado, FalhaDasDespesas>>;
  readonly gerarExtrato: (entrada: {
    readonly usuarioId: string;
    readonly clienteId: string;
    readonly competencia: string;
  }) => Promise<Resultado<DocumentoDeDespesasGerado, FalhaDasDespesas>>;
};

type LinhaDeDespesa = {
  readonly id: string;
  readonly dia: string;
  readonly categoria: string;
  readonly detalhe: string;
  readonly valor: number;
  readonly repassar: boolean;
  readonly foto_ref: string | null;
  readonly visita_id: string | null;
};

function ehJpeg(bytes: Uint8Array): boolean {
  return bytes.length > MARCADOR_DO_JPEG.length && MARCADOR_DO_JPEG.every((byte, posicao) => bytes[posicao] === byte);
}

function mesNormalizado(competencia: string): string {
  return `${competencia.slice(0, 7)}-01`;
}

function inicioDoMesSeguinte(mes: string): string {
  const data = new Date(`${mes}T00:00:00Z`);
  data.setUTCMonth(data.getUTCMonth() + 1);
  return data.toISOString().slice(0, 10);
}

function rotuloDoMes(mes: string): string {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${mes}T12:00:00Z`),
  );
}

function agoraLegivel(): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Cuiaba',
  }).format(new Date());
}

function categoriaLegivel(categoria: string): string {
  const rotulos: Readonly<Record<string, string>> = {
    km: 'Km',
    pedagio: 'Pedágio',
    hospedagem: 'Hospedagem',
    alimentacao: 'Alimentação',
    outra: 'Outra',
  };
  return rotulos[categoria] ?? categoria;
}

async function lerDespesas(
  cliente: ClienteDoServidor,
  consultorId: string,
  mes: string,
): Promise<Resultado<ReadonlyArray<LinhaDeDespesa>, FalhaDasDespesas>> {
  const { data, error } = await cliente
    .from('despesa_do_consultor')
    .select('id, dia, categoria, detalhe, valor, repassar, foto_ref, visita_id')
    .eq('consultor_id', consultorId)
    .eq('situacao', 'aprovada')
    .gte('dia', mes)
    .lt('dia', inicioDoMesSeguinte(mes))
    .order('dia');
  if (error !== null) return falha({ codigo: 'falha_no_servidor' });
  return sucesso(
    (data ?? []).map((linha) => ({
      id: linha.id,
      dia: linha.dia,
      categoria: linha.categoria,
      detalhe: linha.detalhe,
      valor: linha.valor ?? 0,
      repassar: linha.repassar,
      foto_ref: linha.foto_ref,
      visita_id: linha.visita_id,
    })),
  );
}

async function lerNomesDasVisitas(
  cliente: ClienteDoServidor,
  visitas: ReadonlyArray<string>,
): Promise<ReadonlyMap<string, string>> {
  const nomes = new Map<string, string>();
  if (visitas.length === 0) return nomes;
  const { data, error } = await cliente.from('visita').select('id, fazenda_id').in('id', [...visitas]);
  if (error !== null || data === null) return nomes;
  const fazendas = [...new Set(data.map((visita) => visita.fazenda_id))];
  if (fazendas.length === 0) return nomes;
  const lidas = await cliente.from('fazenda').select('id, nome').in('id', fazendas);
  if (lidas.error !== null || lidas.data === null) return nomes;
  const nomeDaFazenda = new Map(lidas.data.map((fazenda) => [fazenda.id, fazenda.nome]));
  for (const visita of data) nomes.set(visita.id, nomeDaFazenda.get(visita.fazenda_id) ?? 'Fazenda');
  return nomes;
}

async function lerCliente(
  cliente: ClienteDoServidor,
  clienteId: string,
): Promise<{ readonly nome: string } | null> {
  const { data } = await cliente.from('cliente').select('nome').eq('id', clienteId).maybeSingle();
  return data === null ? null : { nome: data.nome };
}

async function subirDocumento(
  cliente: ClienteDoServidor,
  entrada: {
    readonly tipo: 'reembolso' | 'extrato';
    readonly competencia: string;
    readonly clienteId: string | null;
    readonly consultorId: string | null;
    readonly geradoPor: string;
    readonly pdf: Uint8Array;
  },
): Promise<Resultado<DocumentoDeDespesasGerado, FalhaDasDespesas>> {
  const documentoId = crypto.randomUUID();
  const caminho = `${entrada.tipo}/${entrada.competencia.slice(0, 7)}/${documentoId}.pdf`;
  const enviado = await cliente.storage
    .from(BUCKET_DOS_DOCUMENTOS)
    .upload(caminho, entrada.pdf, { contentType: TIPO_DO_PDF, upsert: false });
  if (enviado.error !== null) return falha({ codigo: 'falha_no_servidor' });
  const sha256 = await sha256De(entrada.pdf);
  const { error } = await cliente.from('despesa_documento').insert({
    id: documentoId,
    tipo: entrada.tipo,
    competencia: entrada.competencia,
    cliente_id: entrada.clienteId,
    consultor_id: entrada.consultorId,
    caminho,
    sha256,
    bytes: entrada.pdf.length,
    gerado_por: entrada.geradoPor,
  });
  if (error !== null) return falha({ codigo: 'falha_no_servidor' });
  return sucesso({
    documentoId,
    caminho,
    sha256,
    bytes: entrada.pdf.length,
    competencia: entrada.competencia,
  });
}

export function ligarDespesasDoServidor(cliente: ClienteDoServidor): DespesasDoServidor {
  const guardarAnexo: DespesasDoServidor['guardarAnexo'] = async (entrada) => {
    if (entrada.jpeg.length > MAXIMO_DE_BYTES_DO_ANEXO) return falha({ codigo: 'anexo_grande_demais' });
    if (!ehJpeg(entrada.jpeg)) return falha({ codigo: 'anexo_invalido' });
    if (entrada.donoTipo === 'despesa') {
      const { data, error } = await cliente
        .from('despesa_do_consultor')
        .select('consultor_id')
        .eq('id', entrada.donoId)
        .maybeSingle();
      if (error !== null) return falha({ codigo: 'falha_no_servidor' });
      if (data === null) return falha({ codigo: 'despesa_nao_encontrada' });
      if (data.consultor_id !== entrada.usuarioId) return falha({ codigo: 'anexo_de_outra_pessoa' });
    }
    const caminho = `${entrada.donoTipo}/${entrada.donoId}/${entrada.anexoId}.jpg`;
    const existente = await cliente.from('anexo').select('id').eq('id', entrada.anexoId).maybeSingle();
    if (existente.error !== null) return falha({ codigo: 'falha_no_servidor' });
    if (existente.data !== null) return sucesso({ caminho, repeticao: 'ja_guardada' });
    const enviado = await cliente.storage
      .from(BUCKET_DOS_ANEXOS)
      .upload(caminho, entrada.jpeg, { contentType: TIPO_DO_JPEG, upsert: false });
    if (enviado.error !== null && String(Reflect.get(enviado.error, 'statusCode')) !== JA_EXISTE) {
      return falha({ codigo: 'falha_no_servidor' });
    }
    const { error } = await cliente.from('anexo').insert({
      id: entrada.anexoId,
      dono_tipo: entrada.donoTipo,
      dono_id: entrada.donoId,
      caminho,
      bytes: entrada.jpeg.length,
      enviado_por: entrada.usuarioId,
    });
    if (error === null || error.code === LINHA_JA_EXISTE) {
      return sucesso({ caminho, repeticao: 'primeira_vez' });
    }
    return falha({ codigo: 'falha_no_servidor' });
  };

  const enviarMes: DespesasDoServidor['enviarMes'] = async (entrada) => {
    const mes = mesNormalizado(entrada.competencia);
    const { error } = await cliente.rpc('enviar_despesas_do_mes', {
      p_chave: entrada.chave,
      p_autor_id: entrada.usuarioId,
      p_mes: mes,
    });
    if (error === null) return sucesso({ mes });
    if (error.code === '23514') return falha({ codigo: 'nada_para_enviar' });
    return falha({ codigo: 'falha_no_servidor' });
  };

  const decidir: DespesasDoServidor['decidir'] = async (entrada) => {
    const { error } = await cliente.rpc('decidir_despesa', {
      p_chave: entrada.chave,
      p_decisor_id: entrada.usuarioId,
      p_despesa_id: entrada.despesaId,
      p_decisao: entrada.decisao,
      p_motivo: entrada.motivo,
    });
    if (error === null) return sucesso({ id: entrada.despesaId });
    if (error.code === '42501') return falha({ codigo: 'acao_fora_do_perfil' });
    if (error.code === '23514') return falha({ codigo: 'decisao_recusada' });
    return falha({ codigo: 'falha_no_servidor' });
  };

  const gerarReembolso: DespesasDoServidor['gerarReembolso'] = async (entrada) => {
    const mes = mesNormalizado(entrada.competencia);
    const despesas = await lerDespesas(cliente, entrada.usuarioId, mes);
    if (!despesas.ok) return despesas;
    if (despesas.valor.length === 0) return falha({ codigo: 'sem_despesa_aprovada' });
    const nomes = await lerNomesDasVisitas(
      cliente,
      despesas.valor.flatMap((despesa) => despesa.visita_id ?? []),
    );
    const linhas: LinhaDoDocumentoDeDespesas[] = despesas.valor.map((despesa) => ({
      dia: despesa.dia,
      descricao: despesa.detalhe,
      categoria: categoriaLegivel(despesa.categoria),
      destino: despesa.visita_id === null ? 'Sem visita' : (nomes.get(despesa.visita_id) ?? 'Fazenda'),
      valor: despesa.valor,
      comprovante: despesa.categoria === 'km' ? 'Odômetro' : despesa.foto_ref === null ? 'Sem comprovante' : 'Anexo',
    }));
    const total = linhas.reduce((soma, linha) => soma + linha.valor, 0);
    const pdf = await gerarPdfDasDespesas({
      titulo: 'Relatório de reembolso',
      subtitulo: `Competência ${rotuloDoMes(mes)} · despesas aprovadas`,
      geradoEm: agoraLegivel(),
      linhas,
      total,
      rodape:
        'Todas as despesas aprovadas do mês, repassadas ou absorvidas pela Máxima (D-980).\nAs recusadas ficam fora do reembolso.',
    });
    return subirDocumento(cliente, {
      tipo: 'reembolso',
      competencia: mes,
      clienteId: null,
      consultorId: entrada.usuarioId,
      geradoPor: entrada.usuarioId,
      pdf,
    });
  };

  const gerarExtrato: DespesasDoServidor['gerarExtrato'] = async (entrada) => {
    const mes = mesNormalizado(entrada.competencia);
    const autorizado = await cliente.rpc('pode_ver_extrato_do_cliente', {
      p_usuario_id: entrada.usuarioId,
      p_cliente_id: entrada.clienteId,
    });
    if (autorizado.error !== null) return falha({ codigo: 'falha_no_servidor' });
    if (autorizado.data !== true) return falha({ codigo: 'sem_permissao_para_valores' });
    const partes = await cliente
      .from('despesa_parte')
      .select('despesa_id, valor, cliente_id')
      .eq('cliente_id', entrada.clienteId)
      .eq('repassar', true);
    if (partes.error !== null) return falha({ codigo: 'falha_no_servidor' });
    const ids = [...new Set((partes.data ?? []).map((parte) => parte.despesa_id))];
    if (ids.length === 0) return falha({ codigo: 'sem_parte_repassada' });
    const { data, error } = await cliente
      .from('despesa_do_consultor')
      .select('id, dia, categoria, detalhe, valor, repassar, foto_ref, visita_id')
      .in('id', ids)
      .eq('situacao', 'aprovada')
      .gte('dia', mes)
      .lt('dia', inicioDoMesSeguinte(mes))
      .order('dia');
    if (error !== null) return falha({ codigo: 'falha_no_servidor' });
    const aprovadas = new Map(
      (data ?? []).map((linha) => [
        linha.id,
        {
          id: linha.id,
          dia: linha.dia,
          categoria: linha.categoria,
          detalhe: linha.detalhe,
          valor: linha.valor ?? 0,
          repassar: linha.repassar,
          foto_ref: linha.foto_ref,
          visita_id: linha.visita_id,
        } satisfies LinhaDeDespesa,
      ]),
    );
    const valorDaParte = new Map<string, number>();
    for (const parte of partes.data ?? []) {
      valorDaParte.set(parte.despesa_id, (valorDaParte.get(parte.despesa_id) ?? 0) + parte.valor);
    }
    const escolhidas = [...aprovadas.values()].filter((despesa) => valorDaParte.has(despesa.id));
    if (escolhidas.length === 0) return falha({ codigo: 'sem_parte_repassada' });
    const nomes = await lerNomesDasVisitas(
      cliente,
      escolhidas.flatMap((despesa) => despesa.visita_id ?? []),
    );
    const clienteDaFazenda = await lerCliente(cliente, entrada.clienteId);
    const linhas: LinhaDoDocumentoDeDespesas[] = escolhidas.map((despesa) => ({
      dia: despesa.dia,
      descricao: despesa.detalhe,
      categoria: categoriaLegivel(despesa.categoria),
      destino: despesa.visita_id === null ? 'Sem visita' : (nomes.get(despesa.visita_id) ?? 'Fazenda'),
      valor: valorDaParte.get(despesa.id) ?? 0,
      comprovante: despesa.categoria === 'km' ? 'Odômetro' : despesa.foto_ref === null ? 'Sem comprovante' : 'Anexo',
    }));
    const total = linhas.reduce((soma, linha) => soma + linha.valor, 0);
    const pdf = await gerarPdfDasDespesas({
      titulo: 'Extrato de despesas repassadas',
      subtitulo: `${clienteDaFazenda?.nome ?? 'Cliente'} · competência ${rotuloDoMes(mes)}`,
      geradoEm: agoraLegivel(),
      linhas,
      total,
      rodape:
        'Só as partes repassadas ao cliente e aprovadas pelo gestor entram neste extrato (D-980).\nCobrança e contestação ficam fora do sistema.',
    });
    const gerado = await subirDocumento(cliente, {
      tipo: 'extrato',
      competencia: mes,
      clienteId: entrada.clienteId,
      consultorId: null,
      geradoPor: entrada.usuarioId,
      pdf,
    });
    if (gerado.ok) {
      await cliente.rpc('avisar_extrato_disponivel', {
        p_cliente_id: entrada.clienteId,
        p_documento_id: gerado.valor.documentoId,
        p_competencia: mes,
      });
    }
    return gerado;
  };

  return { cliente, guardarAnexo, enviarMes, decidir, gerarReembolso, gerarExtrato };
}

export function comporDespesas(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): DespesasDoServidor {
  return ligarDespesasDoServidor(criarClienteDoServidor(ambiente));
}
