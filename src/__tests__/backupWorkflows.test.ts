import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const raiz = resolve(__dirname, '../..');
const ler = (caminho: string) => readFileSync(resolve(raiz, caminho), 'utf8');
const backup = ler('.github/workflows/backup-diario.yml');
const restauracao = ler('.github/workflows/backup-restauracao.yml');
const ci = ler('.github/workflows/ci.yml');
const scripts = [
  'fazer-backup.sh',
  'transferir-vps.sh',
  'guardar-e-rotacionar.sh',
  'restaurar-e-conferir.sh',
  'instalar-ferramentas.sh',
  'copiar-storage.mjs',
  'rotacionar-backups.mjs',
].map((nome) => ler(`scripts/backup/${nome}`));

describe('A4 · D-1005 · o workflow do backup diário', () => {
  it('nasce desligado: só roda com a variável BACKUP_DIARIO_LIGADO e na main', () => {
    const condicao = "if: ${{ vars.BACKUP_DIARIO_LIGADO == 'true' && github.ref == 'refs/heads/main' }}";
    expect(backup).toContain(condicao);
    expect(restauracao).toContain(condicao);
    expect(backup).toContain('jobs:\n  backup:\n');
    expect(restauracao).toContain('jobs:\n  restaurar:\n');
    expect(backup.match(/runs-on:/g)).toHaveLength(1);
    expect(restauracao.match(/runs-on:/g)).toHaveLength(1);
  });

  it('roda uma vez por dia e também à mão, em fila, no environment producao', () => {
    expect(backup).toMatch(/schedule:\n\s+- cron: '30 6 \* \* \*'/);
    expect(backup).toMatch(/workflow_dispatch:/);
    expect(backup).toMatch(/concurrency:\n\s+group: backup-diario\n\s+cancel-in-progress: false/);
    expect(backup).toContain('environment: producao\n');
    expect(backup).toMatch(/^permissions:\n {2}contents: read$/m);
  });

  it('faz Storage, dump cifrado e envio, nessa ordem, e limpa o runner', () => {
    const posicoes = [
      backup.indexOf('scripts/backup/copiar-storage.mjs'),
      backup.indexOf('scripts/backup/fazer-backup.sh'),
      backup.indexOf('scripts/backup/transferir-vps.sh enviar'),
    ];
    expect(posicoes.every((posicao) => posicao > 0)).toBe(true);
    expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b));
    expect(backup).toContain('rm -rf "$PASTA_DO_STORAGE"');
    expect(backup).toContain('rm -rf "$PASTA_DAS_COPIAS"');
  });

  it('o backup só leva a chave pública age e a chave SSH de escrita; a privada nunca entra no environment producao', () => {
    expect(backup).toContain('AGE_DESTINATARIO: ${{ secrets.BACKUP_AGE_DESTINATARIO }}');
    expect(backup).toContain('VPS_SSH_CHAVE: ${{ secrets.BACKUP_SSH_CHAVE_ESCRITA }}');
    expect(backup).not.toMatch(/BACKUP_AGE_IDENTIDADE|CHAVE_LEITURA/);
  });

  it('o teste de restauração roda todo mês num environment com aprovação, com a chave só de leitura', () => {
    expect(restauracao).toMatch(/schedule:\n\s+- cron: '0 12 1 \* \*'/);
    expect(restauracao).toContain('environment: backup-restauracao\n');
    expect(restauracao).toContain('VPS_SSH_CHAVE: ${{ secrets.BACKUP_SSH_CHAVE_LEITURA }}');
    expect(restauracao).toContain('transferir-vps.sh baixar-a-mais-recente');
    expect(restauracao).toContain('scripts/backup/restaurar-e-conferir.sh');
    expect(restauracao).not.toMatch(/CHAVE_ESCRITA|BANCO_URL|SUPABASE_SECRET_KEY/);
    expect(restauracao).toMatch(/image: supabase\/postgres:17[^\s]*@sha256:[0-9a-f]{64}/);
    expect(restauracao).toContain('rm -rf "$CHAVE_DO_DONO" "$PASTA_BAIXADA"');
  });

  it('nenhum host, chave ou endereço da produção está escrito no repositório', () => {
    for (const texto of [backup, restauracao, ...scripts]) {
      expect(texto).not.toMatch(/ayilvxvjutisbaukhmyw|vyqhrmmhimrrmdufnzdn|omnbwnwskhckqgekqidx/);
      expect(texto).not.toMatch(/age1[02-9ac-hj-np-z]{58}/);
      expect(texto).not.toMatch(/AGE-SECRET-KEY-|BEGIN OPENSSH PRIVATE KEY/);
      expect(texto).not.toMatch(/(?<![\d.:])(?!127\.0\.0\.1(?![\d.]))\d{1,3}(\.\d{1,3}){3}(?![\d.])/);
    }
  });

  it('o CI prova o backup com dados falsos e passa o lint nos dois workflows', () => {
    expect(ci).toMatch(/\n {2}backup:\n[\s\S]*?bash scripts\/backup\/testar-backup\.sh/);
    expect(ci).toContain('actionlint" .github/workflows/backup-diario.yml .github/workflows/backup-restauracao.yml');
    expect(ci).toContain('shellcheck scripts/backup/*.sh');
    expect(ci).toMatch(/backup:\n\s+- 'scripts\/backup\/\*\*'\n\s+- '\.github\/workflows\/backup-\*\.yml'/);
  });
});
