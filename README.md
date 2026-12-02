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

## Database commands

- `npm run db:up` starts the local PostgreSQL container.
- `npm run db:down` stops the container and keeps its data volume.
- `npm run db:logs` follows the database logs.
- `npm run db:migrate -- --name init` creates and applies a development migration after adding models to `prisma/schema.prisma`.
- `npm run db:studio` opens Prisma Studio.

The local connection string is in `.env`, which is ignored by Git. Copy `.env.example` when creating another environment and update its credentials there. The credentials in this project are for local development only.
