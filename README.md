This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Releases

Every green push to `main` publishes `ghcr.io/shimmy-aga/debt-tracker:main` (staging follows it) and `sha-<commit>`. Prod follows `:stable`: run **Actions → release** (or push a `v*` tag) to move it to an already-built commit; pick an older commit to roll back. See [Optidigi/infra](https://github.com/Optidigi/infra) "Release channels".

Deployment config (hostname, data path, secrets) lives in the Optidigi infra repo, not here.
Runtime needs `NEXTAUTH_SECRET` and `NEXTAUTH_URL`; SQLite data is stored in `/data`.
