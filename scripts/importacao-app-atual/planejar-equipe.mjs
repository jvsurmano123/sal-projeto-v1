import { diaDaFazenda } from './planejar-lotes.mjs';

export const TABELA_DE_PERFIS = 'profiles';

const chaveDoDePara = (tabelaOrigem, idOrigem, tabelaDestino) => `${tabelaOrigem}:${idOrigem}:${tabelaDestino}`;

const temTexto = (texto) => typeof texto === 'string' && texto.trim() !== '';

export function motivoParaNaoCriarAPessoa(consultor) {
  if (consultor.usuarioTipo === 'fazenda') return 'usuario_de_fazenda';
  if (consultor.usuarioTipo === 'maxima') return null;
  if (!temTexto(consultor.email)) return 'sem_email';
  if (consultor.emailEmUsoPorOutro) return 'email_em_uso';
  if (!temTexto(consultor.nome)) return 'sem_nome';
  return null;
}

export function planejarImportacaoDaEquipe({ origem, destino, gerarId, agora }) {
  const idsExistentes = new Map(
    destino.ligacoes.map((ligacao) => [
      chaveDoDePara(ligacao.tabelaOrigem, ligacao.idOrigem, ligacao.tabelaDestino),
      ligacao.idDestino,
    ]),
  );
  const fazendaDaOrigem = new Map(
    destino.ligacoes
      .filter((ligacao) => ligacao.tabelaOrigem === 'farms' && ligacao.tabelaDestino === 'fazenda')
      .map((ligacao) => [ligacao.idOrigem, ligacao.idDestino]),
  );
  const consultoresPorFazenda = new Map();
  for (const consultor of origem.consultores) {
    if (!consultor.fazendaOrigemId) continue;
    consultoresPorFazenda.set(consultor.fazendaOrigemId, (consultoresPorFazenda.get(consultor.fazendaOrigemId) ?? 0) + 1);
  }

  const plano = {
    usuarios: [],
    equipe: [],
    atribuicoes: [],
    revisoesDeConsultor: [],
    perfisResolvidos: [],
    dePara: [],
  };

  const jaLigado = (idOrigem, tabelaDestino) => idsExistentes.has(chaveDoDePara(TABELA_DE_PERFIS, idOrigem, tabelaDestino));
  const ligar = (idOrigem, tabelaDestino, idDestino) =>
    plano.dePara.push({ tabelaOrigem: TABELA_DE_PERFIS, idOrigem, tabelaDestino, idDestino });
  const revisoesExistentes = new Map(destino.revisoesDeConsultor.map((revisao) => [revisao.perfilOrigemId, revisao]));
  const revisar = (consultor, motivo, fazendaId = null, usuarioId = null) => {
    const existente = revisoesExistentes.get(consultor.id);
    if (
      existente &&
      (existente.resolvida ||
        (existente.motivo === motivo && existente.fazendaId === fazendaId && existente.usuarioId === usuarioId))
    ) {
      return;
    }
    plano.revisoesDeConsultor.push({
      id: gerarId(`${TABELA_DE_PERFIS}:${consultor.id}:revisao_consultor`),
      perfilOrigemId: consultor.id,
      motivo,
      fazendaId,
      usuarioId,
    });
  };

  const consultores = [...origem.consultores].sort((a, b) => a.id.localeCompare(b.id));
  for (const consultor of consultores) {
    if (!consultor.fazendaOrigemId) {
      if (consultor.usuarioTipo === 'maxima') plano.perfisResolvidos.push(consultor.id);
      else revisar(consultor, 'sem_fazenda');
      continue;
    }
    const fazendaId = fazendaDaOrigem.get(consultor.fazendaOrigemId);
    if (!fazendaId) {
      revisar(consultor, 'fazenda_nao_importada');
      continue;
    }

    if (!jaLigado(consultor.id, 'usuario')) {
      const motivo = motivoParaNaoCriarAPessoa(consultor);
      if (motivo) {
        revisar(consultor, motivo, fazendaId);
        continue;
      }
      if (consultor.usuarioTipo !== 'maxima') {
        plano.usuarios.push({ id: consultor.id, nome: consultor.nome.trim(), email: consultor.email.trim() });
      }
      ligar(consultor.id, 'usuario', consultor.id);
    }

    if (!jaLigado(consultor.id, 'equipe_maxima') && !consultor.jaEConsultor) {
      const id = gerarId(`${TABELA_DE_PERFIS}:${consultor.id}:equipe_maxima`);
      plano.equipe.push({ id, usuarioId: consultor.id });
      ligar(consultor.id, 'equipe_maxima', id);
    }

    if (jaLigado(consultor.id, 'atribuicao_cliente')) {
      plano.perfisResolvidos.push(consultor.id);
      continue;
    }
    const clienteId = destino.clientePorFazenda[fazendaId];
    const responsaveis = destino.responsaveisPorCliente[clienteId] ?? [];
    if (responsaveis.includes(consultor.id)) {
      plano.perfisResolvidos.push(consultor.id);
      continue;
    }
    if (consultoresPorFazenda.get(consultor.fazendaOrigemId) > 1) {
      revisar(consultor, 'varios_na_fazenda', fazendaId, consultor.id);
      continue;
    }
    if (responsaveis.length > 0) {
      revisar(consultor, 'cliente_com_responsavel', fazendaId, consultor.id);
      continue;
    }
    const id = gerarId(`${TABELA_DE_PERFIS}:${consultor.id}:atribuicao_cliente`);
    plano.atribuicoes.push({
      id,
      clienteId,
      consultorId: consultor.id,
      inicio: diaDaFazenda(agora, destino.fusoPorFazenda[fazendaId]),
    });
    ligar(consultor.id, 'atribuicao_cliente', id);
    plano.perfisResolvidos.push(consultor.id);
  }

  return plano;
}
