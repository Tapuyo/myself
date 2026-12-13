# n8n test instance

A separate n8n (2.50.9) for importing and testing workflows from
[zie619/n8n-workflows](https://github.com/zie619/n8n-workflows), kept apart from the
existing `n8n` container on port 5678.

- Editor: http://localhost:5679 (first visit asks you to create the local owner account)
- Data lives in the Docker volume `n8n_n8n_data`, not in this repo.

## Start / stop

```powershell
docker compose up -d
```

```powershell
docker compose down
```

## Import workflows

Take workflows from the repo's **pre-damage commit** `c4885ee`, not from `main`:
`https://github.com/zie619/n8n-workflows/tree/c4885eee92ef14af8e29e78d3ec9bc7bf3c3bfad/workflows`

1. Prepare them. This adds a missing name (about half the files have none) and copies them into `./workflows`:

   ```powershell
   python prepare.py path\to\0315_Manual_Comparedatasets_Automate_Triggered.json
   ```

2. Import everything in `./workflows`. One file with a removed node, such as `function` or `cron`, aborts the
   whole batch, so import files one at a time if this fails:

   ```powershell
   docker exec n8n-test n8n import:workflow --separate --input=/import
   ```

## Run one from the command line

```powershell
docker exec n8n-test n8n list:workflow
```

```powershell
docker exec -e N8N_RUNNERS_BROKER_PORT=5690 n8n-test n8n execute --id=<workflow id> --rawOutput
```

`N8N_RUNNERS_BROKER_PORT` has to differ from the server's, or `execute` fails with "Task Broker's port is already in use".
Workflows that use Gmail, OpenAI and so on need their credentials added in the editor first.
