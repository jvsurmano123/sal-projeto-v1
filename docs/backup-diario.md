# Backup diário cifrado da produção (A4)

O plano gratuito do Supabase não tem backup (D-1005). Todo dia, um workflow copia o banco e os arquivos da
produção, cifra tudo com a **chave pública do dono** e grava na VPS. Só a chave privada do dono abre a cópia: nem os
agentes que rodam na VPS, nem o GitHub, nem quem tiver a chave SSH de envio conseguem ler o conteúdo.

> **O workflow nasce desligado.** Nada roda até o dono criar a variável de repositório `BACKUP_DIARIO_LIGADO` com o
> valor `true` (passo 6). Até lá, nem o agendamento nem o disparo manual fazem nada.

## Como funciona

| Etapa | Onde roda | O que faz |
| --- | --- | --- |
| 1. Storage | GitHub (`backup-diario.yml`, environment `producao`) | Lista **todos** os buckets, privados e públicos, e baixa os objetos alterados desde o dia 1 do mês (com 48 horas de folga): cada cópia diária acumula o mês inteiro, então um dia sem backup não perde nada. Nos dias 1 e 2 do mês (fuso de São Paulo) ou no disparo com "completa", baixa todos e marca a cópia com `STORAGE_COMPLETO`. Um `manifesto.json` lista todos os objetos que existem |
| 2. Banco | GitHub | Abre uma transação de leitura, conta as linhas de cada tabela dos esquemas `public`, `central`, `seguranca`, `migracao` e `auth` (os logins) e faz o `pg_dump` (formato custom) **na mesma foto** do banco |
| 3. Cifragem | GitHub | `age` com a chave pública do dono. Saem `banco.dump.age`, `contagens.tsv.age`, `storage.tar.age` e o `SHA256SUMS`. Nada em claro sai do runner |
| 4. Envio | GitHub → VPS | `rsync` por SSH com o usuário `backup-escrita`, preso pelo `rrsync -wo -no-del` na pasta `entrada`: **só grava**, não lê nem apaga |
| 5. Guarda e rotação | VPS (cron do dono, D-1034) | Move a cópia completa e conferida da `entrada` para `copias` (que o usuário de envio não alcança) e aplica a rotação: **30 diárias + 12 mensais** (a primeira cópia completa de cada mês; sem completa no mês, a primeira cópia) |
| 6. Teste de restauração | GitHub (`backup-restauracao.yml`, environment `backup-restauracao`, com aprovação) | Todo dia 1, às 9h de Brasília, baixa a cópia mais recente com o usuário `backup-leitura` (`rrsync -ro`), decifra no runner, restaura num Postgres temporário igual ao da Supabase e confere as contagens por tabela, inclusive as dos logins, num banco temporário separado |

O log e o resumo dos dois workflows mostram **só tamanhos e totais** (quantas tabelas, quantas linhas, quantos
objetos), nunca nome de objeto nem dado do banco.

Se a chave SSH de envio vazar, quem a tiver só consegue gravar na `entrada`. As cópias guardadas ficam em `copias`,
de outro dono. A VPS **nunca substitui** uma cópia já guardada, recusa cópia com data fora da janela de anteontem a
amanhã e recusa link simbólico ou arquivo especial.

**O que o teste mensal prova:** a cópia baixa, a soma confere, o `age` decifra (o `age` autentica: arquivo
corrompido não decifra), o `pg_restore` recria as tabelas dos cinco esquemas, com os logins, e as contagens batem uma a uma com as
da hora do backup. Erros do `pg_restore` fora das tabelas (por exemplo, a chave estrangeira para `auth.users`,
que é restaurado num banco separado) só aparecem como total.

**O que deixa a execução vermelha em vez de guardar uma cópia ruim:** Storage sem nenhum bucket, banco sem tabela nos
esquemas conferidos, `auth.users` ausente ou vazia, soma que não confere, contagem diferente depois da restauração e,
no teste mensal, a cópia mais recente com mais de 2 dias (`IDADE_MAXIMA_EM_DIAS`).

## O que o CI prova sem tocar a produção

O job `backup` do `ci.yml` roda em todo PR que mexe em `scripts/backup/**` ou nos workflows `backup-*`:

- `actionlint` (com `shellcheck`) nos dois workflows e `shellcheck` nos scripts;
- `scripts/backup/testar-backup.sh`, com um Postgres 17 descartável e dados falsos: faz o backup, confere que os
  `.age` não abrem com outra chave e não têm dado em claro, roda a guarda e a rotação da VPS em pastas locais, recusa
  cópia com data antiga, restaura e confere as contagens, e falha com arquivo corrompido e com a chave errada. No fim,
  confere que nenhum log tem o dado falso;
- os testes do vitest `src/__tests__/backupRotacao.test.ts` (exatamente 30 diárias e 12 mensais),
  `backupStorage.test.ts` (cópia incremental e completa, de todos os buckets) e `backupWorkflows.test.ts`.

## Passo a passo do dono

Faça na ordem. Nenhum agente executa estes passos: eles mexem na VPS, nas chaves e nos environments.

### 1. Gerar o par de chaves `age` (no seu computador, não na VPS)

```bash
age-keygen -o central-backup-chave-privada.txt
```

O comando mostra a **chave pública** (`age1…`). A chave privada fica no arquivo.

- Guarde o arquivo da chave privada **fora da VPS e fora do repositório**: no gerenciador de senhas e numa cópia
  offline (pendrive guardado). **Sem ela, nenhum backup abre.** Se ela se perder, gere um par novo e troque os dois
  segredos: as cópias antigas continuam abrindo só com a chave antiga.
- A chave pública não é segredo, mas fica no secret `BACKUP_AGE_DESTINATARIO` (passo 4) para o repositório não ter
  nenhuma chave escrita.

### 2. Preparar a VPS (como root)

Conferir as ferramentas (o `rrsync` vem com o `rsync` do Ubuntu 24.04):

```bash
command -v rsync rrsync node sha256sum
```

Criar os dois usuários sem senha, os grupos e as pastas:

```bash
adduser --disabled-password --gecos "" backup-escrita
adduser --disabled-password --gecos "" backup-leitura
mkdir -p /srv/backups-central/entrada /srv/backups-central/copias /opt/backup-central
chown backup-escrita:backup-escrita /srv/backups-central/entrada
chmod 750 /srv/backups-central/entrada
chown root:backup-leitura /srv/backups-central/copias
chmod 750 /srv/backups-central/copias
```

Gerar as duas chaves SSH (no seu computador) e prender cada uma ao seu papel:

```bash
ssh-keygen -t ed25519 -N "" -C backup-escrita-github -f backup-escrita
ssh-keygen -t ed25519 -N "" -C backup-leitura-github -f backup-leitura
```

Na VPS, uma linha em cada `authorized_keys` (cole o conteúdo do `.pub` no lugar de `ssh-ed25519 AAAA…`):

```bash
install -d -m 700 -o backup-escrita -g backup-escrita /home/backup-escrita/.ssh
echo 'command="/usr/bin/rrsync -wo -no-del -munge /srv/backups-central/entrada",restrict ssh-ed25519 AAAA… backup-escrita-github' \
  > /home/backup-escrita/.ssh/authorized_keys
chown backup-escrita:backup-escrita /home/backup-escrita/.ssh/authorized_keys
chmod 600 /home/backup-escrita/.ssh/authorized_keys

install -d -m 700 -o backup-leitura -g backup-leitura /home/backup-leitura/.ssh
echo 'command="/usr/bin/rrsync -ro /srv/backups-central/copias",restrict ssh-ed25519 AAAA… backup-leitura-github' \
  > /home/backup-leitura/.ssh/authorized_keys
chown backup-leitura:backup-leitura /home/backup-leitura/.ssh/authorized_keys
chmod 600 /home/backup-leitura/.ssh/authorized_keys
```

- `-wo` só grava, `-no-del` impede apagar, `-munge` desarma links simbólicos enviados, `-ro` só lê. O `restrict`
  desliga terminal, túnel e repasse de portas.
- Se o SSH da VPS só aceita alguns usuários (`AllowUsers` no `sshd_config`), inclua os dois.

Guardar a linha da chave do host para o GitHub conferir que fala com a VPS certa (`known_hosts`):

```bash
ssh-keyscan -t ed25519 <endereço-da-vps>
```

Confira a impressão digital (`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` na VPS) antes de usar a linha.

### 3. Instalar a guarda e a rotação na VPS (cron do dono, D-1034)

Copie os dois scripts da `main` para a VPS (só eles; o cron não depende do repositório):

```bash
install -m 755 scripts/backup/guardar-e-rotacionar.sh /opt/backup-central/
install -m 644 scripts/backup/rotacionar-backups.mjs /opt/backup-central/
```

Crie `/etc/cron.d/backup-central`. O script chama o `node` pelo `PATH`: se `command -v node` não estiver em
`/usr/local/bin` nem em `/usr/bin` (por exemplo, instalado por nvm), acrescente essa pasta ao `PATH` da primeira linha.

```cron
PATH=/usr/local/bin:/usr/bin:/bin
GRUPO_DE_LEITURA=backup-leitura
15 * * * * root /opt/backup-central/guardar-e-rotacionar.sh /srv/backups-central/entrada /srv/backups-central/copias >>/var/log/backup-central.log 2>&1
```

- Roda de hora em hora: o agendamento do GitHub pode atrasar, e o script só move cópias completas (o `SHA256SUMS` é
  enviado por último) e conferidas pela soma. Rodar de novo não muda nada.
- Saída com erro (cópia recusada ou corrompida) fica no `/var/log/backup-central.log` com o motivo. Uma cópia
  recusada fica na `entrada` até você apagar. Isso inclui uma segunda cópia do mesmo dia (por exemplo, um disparo
  manual depois do agendado): a primeira fica e a segunda é recusada.
- Para ver o que a rotação faria sem apagar: `node /opt/backup-central/rotacionar-backups.mjs /srv/backups-central/copias`.
- Sempre que os scripts mudarem na `main`, copie de novo.

### 4. Cadastrar os segredos no environment `producao`

O `producao` já tem `BANCO_URL` (Session pooler, porta 5432; o backup precisa do modo sessão), `SUPABASE_SECRET_KEY`
e a variável `SUPABASE_PROJECT_REF`. Acrescente:

| Nome | Tipo | Valor |
| --- | --- | --- |
| `BACKUP_AGE_DESTINATARIO` | secret | a chave pública `age1…` do passo 1 |
| `BACKUP_SSH_CHAVE_ESCRITA` | secret | o conteúdo do arquivo `backup-escrita` (chave privada SSH de envio) |
| `BACKUP_SSH_USUARIO_ESCRITA` | secret | `backup-escrita` |
| `BACKUP_SSH_HOST` | secret | endereço da VPS |
| `BACKUP_SSH_PORTA` | secret (opcional) | porta do SSH, se não for 22 |
| `BACKUP_SSH_HOSTS_CONHECIDOS` | secret | a linha do `ssh-keyscan` do passo 2 |

A chave privada `age` **nunca** entra no `producao`.

### 5. Criar o environment `backup-restauracao`, com aprovação (antes de ligar)

> **Faça este passo antes do passo 6.** Se a variável for ligada sem este environment, o GitHub cria o
> `backup-restauracao` sozinho na primeira execução, **sem revisor e sem limite de ramo**.

GitHub > Settings > Environments > New environment `backup-restauracao`:

- **Required reviewers:** o dono. Sem a sua aprovação o teste não roda (ele usa a chave privada).
- **Deployment branches:** só a `main`.
- Secrets:

| Nome | Valor |
| --- | --- |
| `BACKUP_AGE_IDENTIDADE` | o conteúdo inteiro do arquivo da chave privada `age` (passo 1) |
| `BACKUP_SSH_CHAVE_LEITURA` | o conteúdo do arquivo `backup-leitura` (chave privada SSH de leitura) |
| `BACKUP_SSH_USUARIO_LEITURA` | `backup-leitura` |
| `BACKUP_SSH_HOST` | endereço da VPS |
| `BACKUP_SSH_PORTA` | porta do SSH, se não for 22 (opcional) |
| `BACKUP_SSH_HOSTS_CONHECIDOS` | a linha do `ssh-keyscan` do passo 2 |

A chave privada `age` fica só aqui e no seu cofre. Ela é escrita num arquivo do runner durante o teste e apagada no
fim, mesmo se o teste falhar.

### 6. Ligar e testar

1. Confira que o environment `backup-restauracao` já existe, com você como revisor e só a `main` (passo 5). Só
   então: GitHub > Settings > Secrets and variables > Actions > **Variables** > New repository variable:
   `BACKUP_DIARIO_LIGADO` = `true`. Para desligar tudo, apague a variável ou troque para `false`.
2. Actions > **Backup diário** > Run workflow, na `main`, com **completa** marcado (a primeira cópia leva todos os
   arquivos).
3. Na VPS, depois de até uma hora (ou rodando o cron à mão): `ls -la /srv/backups-central/copias/<data-de-hoje>`
   mostra os três `.age` e o `SHA256SUMS`. Confira que não abrem sem a chave:
   `head -c 40 /srv/backups-central/copias/<data>/banco.dump.age` mostra só `age-encryption.org/v1` e binário.
4. Actions > **Teste de restauração do backup** > Run workflow, e aprove no `backup-restauracao`. O resumo mostra
   "tabelas conferidas: N; iguais: N; diferentes: 0".

### 7. Alertas

Backup ou teste com falha deixa a execução vermelha, e o GitHub avisa por e-mail quem fez o último commit que mexeu no
`schedule` do workflow e quem disparou a execução manual. Confira em GitHub > Settings (da sua conta) > Notifications
> Actions que "Send notifications for failed workflows only" está ligado. Se o coordenador também precisa receber,
ele mesmo liga a mesma opção e assina o repositório ("Watch > Custom > Actions").

## Restaurar a produção a partir do backup

Faça no seu computador (onde está a chave privada), nunca na VPS. Ensaie antes num projeto Supabase de teste.

1. **Segure a publicação**: o `Publicar` só roda no passo 4, para montar a estrutura; nenhum outro disparo até o fim.
2. **Baixe a cópia** escolhida (como root na VPS, ou com a chave de leitura):
   `rsync -r -e "ssh -i backup-leitura" backup-leitura@<vps>:<AAAA-MM-DD>/ ./copia/`
3. **Confira e decifre**:

   ```bash
   cd copia
   sha256sum -c SHA256SUMS
   mkdir -p storage
   age -d -i central-backup-chave-privada.txt -o banco.dump banco.dump.age
   age -d -i central-backup-chave-privada.txt -o contagens.tsv contagens.tsv.age
   age -d -i central-backup-chave-privada.txt storage.tar.age | tar -xf - -C ./storage
   ```

4. **Projeto de destino com a estrutura**: crie um projeto novo na Supabase (Postgres 17, mesma região) ou use o de
   produção se o banco dele estiver perdido. Aponte `SUPABASE_PROJECT_REF`, `BANCO_URL`, `SUPABASE_SECRET_KEY` e
   `SUPABASE_ACCESS_TOKEN` do environment `producao` para ele e rode o `Publicar`: ele aplica todas as migrations
   (tabelas, buckets e políticas do Storage), grava o Vault, expõe o schema `central` e publica as funções. Pegue a
   conexão do **Session pooler** (`URL_DESTINO`) e use o `pg_restore` 17.
5. **Esvaziar o que as migrations semearam**, para os dados da cópia entrarem sem chave repetida:

   ```bash
   psql "$URL_DESTINO" -X -At -c "SELECT format('TRUNCATE %I.%I CASCADE;', schemaname, tablename) FROM pg_tables
     WHERE schemaname IN ('central', 'seguranca', 'migracao')" | psql "$URL_DESTINO" -X -v ON_ERROR_STOP=1
   ```

6. **Usuários do login e dados da Central** (só dados, com gatilhos e chaves estrangeiras desligados durante a carga):

   ```bash
   PGOPTIONS='-c session_replication_role=replica' pg_restore --dbname="$URL_DESTINO" --data-only --no-owner \
     --schema=auth --table=users --table=identities banco.dump
   PGOPTIONS='-c session_replication_role=replica' pg_restore --dbname="$URL_DESTINO" --data-only --no-owner \
     --schema=central --schema=seguranca --schema=migracao banco.dump
   ```

   Confira as contagens com
   `psql "$URL_DESTINO" -X -At -v esquemas="public central seguranca migracao auth" -f scripts/backup/contagens.sql`
   contra o `contagens.tsv`. No `auth`, só `auth.users` e `auth.identities` precisam bater: as sessões não voltam, e cada
   pessoa entra de novo com a mesma senha.
7. **Arquivos**: suba cada pasta de `storage/objetos/<bucket>` para o bucket de mesmo nome, por exemplo com a CLI da
   Supabase: `npx supabase@2.122.1 --experimental storage cp -r storage/objetos/campo-fotos ss:///campo-fotos`.
   Comece pela última cópia **completa** (a que tem `STORAGE_COMPLETO`, dos dias 1 ou 2) e aplique por cima a cópia
   diária mais nova do mesmo mês (cada diária acumula o mês inteiro). O `manifesto.json` da cópia mais nova diz quais
   objetos existiam naquele dia; apague os que não estiverem nele.
8. **Vercel**: se o projeto é novo, atualize as variáveis da Vercel e rode o `Publicar` de novo.
9. **Apague** os arquivos decifrados do seu computador quando terminar.
