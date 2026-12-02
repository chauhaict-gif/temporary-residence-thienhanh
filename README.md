# Temporary Residence

Next.js App Router, TypeScript, Tailwind CSS, Prisma, and PostgreSQL.

## Requirements

- Node.js 22.14.0 (run `nvm use` if you use nvm)
- Docker Desktop with Docker Compose

## Start developing

```bash
npm install
npm run db:up
npm run db:generate
npm run dev
```

Open <http://localhost:3000>.

## Connect to KBTT

The app is based on the KBTT integration guide in `../TaiLieu/` and calls the API from Next.js server routes. Before connecting, fill these variables in `.env` and restart the dev server:

- `KBTT_USERNAME` and `KBTT_PASSWORD`: your accommodation account.
- `KBTT_TOKEN_BASIC_AUTH`: the API 1 Basic credential from the guide, without the `Basic ` prefix.
- `KBTT_SESSION_BASIC_AUTH`: the API 2 and 3 Basic credential from the guide, without the `Basic ` prefix.

Keep these values private. Do not put them in client-side code or commit `.env`. The sample username and password in the guide are examples, not your account. Then choose **Kết nối API** in the app. Public catalogs load through the server, and submitting a form sends that one declaration to KBTT. Guest information and photos are not saved to PostgreSQL by this app.

This setup keeps the KBTT token in the Next.js server process and is intended for local, single-user development. Add app sign-in and shared token storage before exposing it on the internet or running multiple app instances.

## Database commands

- `npm run db:up` starts the local PostgreSQL container.
- `npm run db:down` stops the container and keeps its data volume.
- `npm run db:logs` follows the database logs.
- `npm run db:migrate -- --name init` creates and applies a development migration after adding models to `prisma/schema.prisma`.
- `npm run db:studio` opens Prisma Studio.

The local connection string is in `.env`, which is ignored by Git. Copy `.env.example` when creating another environment and update its credentials there. The credentials in this project are for local development only.
