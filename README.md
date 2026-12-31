# PotPlanner

A self-hosted household budgeting app. Income flows into pots, bills are tracked, and the financial engine tells you exactly where you stand each month.

---

## Self-hosting

You only need Docker. No git clone required.

### 1. Create a folder and add two files

```
mkdir potplanner && cd potplanner
```

**`docker-compose.yml`**

```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 10s

  migrate:
    image: ghcr.io/peterkey/potplanner:migrate
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}
    depends_on:
      db:
        condition: service_healthy
    restart: "no"

  app:
    image: ghcr.io/peterkey/potplanner:latest
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}
      NODE_ENV: production
    ports:
      - "${PORT:-80}:3000"
    depends_on:
      db:
        condition: service_healthy
      migrate:
        condition: service_completed_successfully

volumes:
  postgres_data:
```

**`.env`**

```env
POSTGRES_DB=potplanner
POSTGRES_USER=potplanner
POSTGRES_PASSWORD=change-me

# Optional: change the port the app listens on (default 80)
# PORT=8080
```

### 2. Start

```bash
docker compose up -d
```

Migrations run automatically before the app starts. Open **http://localhost** to get going.

> **There is no login.** Anyone who can reach the app can view and edit everything in it. Run it on a trusted home network only, and do not expose it to the internet.

---

## Configuration

| Variable | Required | Description |
|----------|----------|-------------|
| `POSTGRES_DB` | Yes | Database name |
| `POSTGRES_USER` | Yes | Database user |
| `POSTGRES_PASSWORD` | Yes | Database password |
| `PORT` | No | Port to expose (default `80`) |

---

## Architecture notes

- All monetary values are stored as **integer pence** — never floats
- `transfer_history` is an **append-only ledger** — balances are derived by summing entries
- There is no authentication; access control is left to the network the app runs on
