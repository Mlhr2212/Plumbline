# PlumbLine — What It Is and How to Use It (Plain English)

## What it does, in one paragraph

You manage AWS resources with Terraform — security groups, servers, buckets.
Sometimes someone logs into the AWS console and changes something by hand:
opens SSH to the world, attaches an admin policy, deletes a function.
Terraform will notice eventually, but it won't tell you **who** did it,
**how risky** it is, or **what might break** if you fix it.

PlumbLine watches for that. On a schedule it runs `terraform plan`, reads the
machine-readable result, and turns each surprise change into an incident you
can review: what changed, who probably did it (via CloudTrail logs), how
dangerous it is, what depends on it, and the safest way to fix it — usually a
GitHub pull request, never a silent auto-fix.

## The two features to show people

**Drift Replay** — a timeline for each incident, like a flight recorder:
baseline → someone changed AWS → CloudTrail recorded it → scheduled scan
caught it → risk scored → you reviewed → fixed. Entries marked `inferred`
are educated guesses; `confirmed` entries have evidence.

**Remediation Preview** — before fixing anything, see what the fix would do:
"1 resource modified, 0 destroyed, risk CRITICAL → LOW, no downtime
indicators detected" — with the reasoning spelled out.

## Try it locally (no AWS needed, ~5 minutes)

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/uvicorn app.main:app --reload
```

In another terminal, send it a sample drift scan (a security group where
someone opened SSH to the world):

```bash
cd backend
python3 -c '
import json, urllib.request
plan = json.load(open("tests/fixtures/plan_sg_ssh_open.json"))
body = json.dumps({"environment": "dev", "terraform_exit_code": 2,
                   "plan_json": plan}).encode()
urllib.request.urlopen(urllib.request.Request(
    "http://localhost:8000/api/v1/scans/ingest", data=body,
    headers={"Content-Type": "application/json"}))
'
```

Then explore:

```bash
curl localhost:8000/api/v1/drifts                              # the incident
curl localhost:8000/api/v1/drifts/<id>/timeline                # Drift Replay
curl localhost:8000/api/v1/drifts/<id>/remediation-preview     # what a fix would do
curl localhost:8000/api/v1/overview                            # dashboard summary
```

Interactive API docs: `http://localhost:8000/docs`

## Use it privately on your own Terraform

Downloaded the repo and want PlumbLine as *your* tool? It runs fully offline —
no AWS account required, nothing sent anywhere:

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -e .
PLUMBLINE_STORAGE_BACKEND=sqlite .venv/bin/uvicorn app.main:app --port 8000
```

`sqlite` mode writes everything to one `plumbline.db` file so your drift
history survives restarts (the default `memory` mode forgets on exit).

Scan any of your own Terraform working directories with one command:

```bash
scripts/local_scan.sh path/to/my-infra          # plan → ingest → done
scripts/local_scan.sh path/to/my-infra prod     # tag it as another environment
```

The script runs `terraform plan -detailed-exitcode`, converts to JSON,
redacts Terraform-flagged sensitive values, and POSTs to `localhost:8000`.
No HMAC secret or API key is needed on local backends — those controls exist
for the deployed API, not your laptop. Point the frontend at it
(`PLUMBLINE_API_URL=http://localhost:8000` in `frontend/.env.local`, plus a
`PLUMBLINE_UI_PASSWORD` of your choice so you can sign in and act on incidents) and the
whole investigation UI works on your own data.

If you happen to have AWS credentials configured locally (`aws sso login` or
a profile), CloudTrail attribution also works — the same code path the
deployed service uses. Without credentials, incidents simply show actor
`unknown`; nothing breaks.

## Try the real thing on AWS (the demo)

Prereqs: an AWS sandbox account (NOT production), Terraform ≥1.5, AWS CLI.

1. **Create the PlumbLine infrastructure** — storage tables, the S3 buckets,
   and the IAM role GitHub Actions uses:

   ```bash
   cd terraform/plumbline
   terraform init && terraform apply -var "github_repository=YOUR_USER/Plumbline"
   ```

   Save the outputs — especially `drift_scanner_role_arn` and the table names.

2. **Create the demo environment** — a security group, an EC2 instance, a
   bucket, IAM roles, a Lambda:

   ```bash
   cd ../sandbox
   terraform init && terraform apply
   ```

3. **Run the backend on EC2** (or locally with AWS credentials): set
   `PLUMBLINE_STORAGE_BACKEND=dynamodb` plus the env vars in
   `backend/.env.example`.

4. **Wire up GitHub Actions** — set these on the repo:
   - Secret `AWS_DRIFT_SCAN_ROLE_ARN` → from step 1 output
   - Secret `PLUMBLINE_INGEST_SECRET` → any long random string (same value goes in the backend `.env`)
   - Variable `PLUMBLINE_API_URL` → where the backend is reachable

   Run the `drift-scan` workflow from the Actions tab. Its schedule is paused;
   to scan automatically, uncomment `schedule` in
   `.github/workflows/drift-scan.yml`.

5. **Make a mess on purpose** — in the AWS console, edit the
   `plumbline-sandbox-web` security group and add inbound TCP 22 from
   `0.0.0.0/0`. Run `drift-scan` again and PlumbLine reports a HIGH-severity drift
   incident with a Drift Replay timeline — and if CloudTrail is enabled, the
   IAM identity that made the change.

6. **Fix it** — open the incident, read the remediation preview, request
   reconciliation. Or just run `terraform apply` in `terraform/sandbox` and
   watch the incident resolve itself on the next scan.

## Safety notes

- PlumbLine **detects and explains**; it does not auto-change your
  infrastructure. Auto-remediation exists but is off by default and only
  covers a tiny allowlist (tag fixes, removing public SG rules).
- Use a sandbox account while learning it.
- Never commit AWS keys — GitHub Actions uses OIDC, the backend uses an
  instance role.
