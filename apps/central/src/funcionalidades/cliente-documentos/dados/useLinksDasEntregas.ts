import type { EntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { autorizar } from '@central/dominio';
import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { diaEMes, textoDaFalhaDoLink, type AcaoDoLink, type LinkGerado } from '../../entrega/index.ts';
import type { AcoesDoLink } from '../componentes/CelulaDoLink.tsx';

export type LinkParaMostrar = { readonly titulo: string; readonly link: LinkGerado };

type Andamento = AcoesDoLink['emAndamento'];

function useCompartilha(fazendaId: string): boolean {
  const { lerUsuarioNaFazenda } = useCasosDeUso();
  const [compartilha, setCompartilha] = useState(false);
  useEffect(() => {
    let ativo = true;
    void lerUsuarioNaFazenda(fazendaId).then((usuario) => {
      if (ativo)
        setCompartilha(usuario.ok && autorizar(usuario.valor, { tipo: 'compartilhar_entrega' }, { id: fazendaId }).ok);
    });
    return () => {
      ativo = false;
    };
  }, [lerUsuarioNaFazenda, fazendaId]);
  return compartilha;
}

export function useLinksDasEntregas(fazendaId: string, aoMudar: () => void) {
  const { linksDaEntrega } = useCasosDeUso();
  const compartilha = useCompartilha(fazendaId);
  const [emAndamento, setEmAndamento] = useState<Andamento>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [gerado, setGerado] = useState<LinkParaMostrar | null>(null);

  const comecar = (linha: EntregaDaTelaDeDocumentos, acao: AcaoDoLink) => {
    setEmAndamento({ entregaId: linha.id, acao });
    setAviso(null);
  };

  const acoes: AcoesDoLink = {
    compartilha,
    emAndamento,
    aoGerar: (linha) => {
      comecar(linha, 'gerar');
      void linksDaEntrega.gerar(linha.id).then((resultado) => {
        setEmAndamento(null);
        if (!resultado.ok) {
          setAviso(textoDaFalhaDoLink(resultado.erro, 'gerar'));
          return;
        }
        setGerado({ titulo: `${linha.nome} ${linha.versao}`, link: resultado.valor });
        aoMudar();
      });
    },
    aoRenovar: (linha, linkId) => {
      comecar(linha, 'renovar');
      void linksDaEntrega.renovar(linkId).then((resultado) => {
        setEmAndamento(null);
        setAviso(
          resultado.ok
            ? `Link de ${linha.nome} renovado: vence ${diaEMes(resultado.valor.venceEm)}.`
            : textoDaFalhaDoLink(resultado.erro, 'renovar'),
        );
        if (resultado.ok) aoMudar();
      });
    },
    aoRevogar: (linha, linkId) => {
      comecar(linha, 'revogar');
      void linksDaEntrega.revogar(linkId).then((resultado) => {
        setEmAndamento(null);
        if (!resultado.ok) {
          setAviso(textoDaFalhaDoLink(resultado.erro, 'revogar'));
          return;
        }
        setAviso(`Link de ${linha.nome} revogado: quem tiver o endereço não abre mais.`);
        setGerado((anterior) => (anterior?.link.linkId === linkId ? null : anterior));
        aoMudar();
      });
    },
  };
  return { acoes, aviso, gerado };
}
