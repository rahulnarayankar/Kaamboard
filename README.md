# Kaamboard

Kaamboard is a self-hosted team issue tracker. A team creates projects, records tasks, bugs, and stories, and moves that work across a board. It runs with Docker Compose. No cloud account is required.

The first account becomes the workspace owner. That person invites everyone else. People only see the projects they belong to. A project can stay on the plain board, or the team can plan sprints from the backlog. Starting a sprint puts its issues on the board. Completing a sprint asks where unfinished issues should go, so none are dropped.

My work lists the issues assigned to you, grouped by due date, and shows mentions. A comment can mention a project member with `@` and their name. Search looks through issue titles, descriptions, comments, and messages in the projects you belong to. Each issue keeps a record of who changed what. Set `SMTP_URL` if those mentions should also be emailed. With it unset, the app keeps the notification on My work and sends nothing.

Each project has a message board. Members can post a message and comment on it. People who are not on the project cannot open those messages.

## Run with Docker

1. Copy `.env.example` to `.env`.
2. Set `AUTH_SECRET` to a long random string. The app will not start while it is still the example value.
3. On a machine that other people can reach, set a new database password before the first start. The steps are under [Database password](#database-password).
4. Start the app:

```bash
docker compose up --build
```

Open http://localhost:3000 and create the workspace. Uploaded files are stored in `./data/uploads` by default (`STORAGE=local`). For multiple app instances, set `STORAGE=s3` and the `S3_*` variables (MinIO works), and set `TRUST_PROXY=1` only behind a reverse proxy you control.

## Local development

The development Compose file publishes PostgreSQL on port 5433 so it does not clash with a database already using 5432.

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db
```

In `.env`, point `DATABASE_URL` at `localhost:5433` and set `UPLOAD_DIR` to `./data/uploads`. Then:

```bash
npm install
npx prisma migrate deploy
npm run dev
```

The app is at http://localhost:3000. `npm test` uses a separate `kaamboard_test` database on the same server.

## Backup

Stop the app first so the database and the uploaded files are from the same moment. `scripts/backup.sh` stops the Compose app service, writes the dump, copies `./data/uploads`, then starts that service again. If you are using `npm run dev`, stop that process before the backup and start it again after.

```bash
sh scripts/backup.sh
```

The copy is `backups/TIMESTAMP/kaamboard.sql` plus `backups/TIMESTAMP/uploads`. `backups/` is not committed.

## Restore

Restore replaces the `work` database and `./data/uploads`. Stop `npm run dev` first if it is running. The script asks you to type `restore`.

```bash
sh scripts/restore.sh backups/TIMESTAMP
```

A restore was checked by loading a dump into an empty database. The users and issues matched, and the uploads folder was copied with the dump. Run it on a spare machine before you rely on it for a server you cannot afford to lose.

## Upgrade

Back up, then pull and rebuild. The database lives in the `pgdata` volume and files live in `./data/uploads`, so a rebuild keeps them. The new container applies migrations on start.

```bash
sh scripts/backup.sh
git pull
docker compose up --build -d
```

## HTTPS

On a public server, put Caddy in front of the app and do not publish port 3000. Set `APP_URL` to the `https://` address. The session cookie is marked Secure only when `APP_URL` starts with `https://`.

```bash
cp Caddyfile.example Caddyfile
```

Set `SITE_ADDRESS` to the host name, for example `board.example.com`. Point that name at the server. Then:

```bash
SITE_ADDRESS=board.example.com docker compose -f docker-compose.yml -f docker-compose.proxy.yml up -d --build
```

This needs Docker Compose 2.24 or newer, because the proxy file removes the app’s published port. Caddy obtains the certificate. Open `https://board.example.com`.

## Database password

The default password is `work`. Change it before the first start on any server other people can reach. Use letters and numbers so the connection string stays valid.

In `.env`, set `POSTGRES_PASSWORD` and use that same password in `DATABASE_URL`. Compose reads `POSTGRES_PASSWORD` when it creates the database. The app container uses it in its own connection string.

Changing `.env` later does not change a password Postgres has already stored. With the app stopped:

```bash
docker compose exec db psql -U work -d kaamboard -c "ALTER USER work WITH PASSWORD 'the-new-password';"
```

Put `the-new-password` in `POSTGRES_PASSWORD` and in `DATABASE_URL`, then start the app again.

## Licence

Kaamboard is released under the [MIT licence](LICENSE).
