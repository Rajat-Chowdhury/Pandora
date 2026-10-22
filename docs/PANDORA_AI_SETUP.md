# Pandora AI: one shared OmniRoute on Oracle Cloud Always Free (D-279)

Pandora gives every user free AI with nothing to connect. Your server runs one **OmniRoute** gateway that holds
Pandora's free-tier accounts and falls through them when one runs out. Vercel calls it with one secret key.

```
Pandora (Vercel, server only) --HTTPS + key--> Caddy :443 --/v1 only--> OmniRoute (localhost) --> Gemini, Groq, Cerebras, Mistral, GitHub Models, OpenRouter
                                                                         dashboard: only through an SSH tunnel
```

You enter every key and password yourself. None of them go in the repo or in chat.

## 1. The free server (about 20 minutes)

1. Sign up at **cloud.oracle.com** (Always Free; the card is for verification only). Pick a home region close to
   your users. It can't be changed later.
2. **Compute → Instances → Create instance**
   - Image: **Ubuntu 24.04**
   - Shape: **Ampere (VM.Standard.A1.Flex)**, 1 OCPU, 6 GB memory (Always Free covers up to 4 OCPU / 24 GB).
     If it says "out of capacity", use **VM.Standard.E2.1.Micro** (also Always Free, 1 GB). Live setup (2026-10-21):
     `pandora-ai` in Mumbai on E2.1.Micro with 2 GB swap, public IP 130.210.18.99.
   - Networking: new VCN + new public subnet. If the public-IP switch is greyed out, add it after creation:
     instance → Networking → VNIC → IP administration → ⋯ → Edit → Ephemeral public IP.
   - Add your SSH public key and create the instance. Note its **public IP**.
3. **Networking → your VCN → Security list → Add ingress rules**: TCP **80** and **443** from `0.0.0.0/0`. Don't open 20128/20129.
4. SSH in (`ssh ubuntu@<IP>`) and open the same ports in Ubuntu's firewall (Oracle images block them by default):
   ```bash
   sudo iptables -I INPUT 4 -p tcp --dport 80 -j ACCEPT && sudo iptables -I INPUT 4 -p tcp --dport 443 -j ACCEPT && sudo netfilter-persistent save
   ```
5. Install Docker:
   ```bash
   curl -fsSL https://get.docker.com | sudo sh && sudo usermod -aG docker ubuntu && exit
   ```
   (SSH back in afterwards.)

## 2. OmniRoute (about 10 minutes)

```bash
git clone https://github.com/diegosouzapw/OmniRoute.git && cd OmniRoute
cp .env.selfhost.example .env
nano .env
```
In `.env` set:
- `REQUIRE_API_KEY=true` (so nobody can use the AI without your key)
- keep `APP_BIND_HOST=127.0.0.1` (only Caddy and your SSH tunnel can reach it)
- `OMNIROUTE_MEMORY_MB=1024` (512 on the 1 GB micro machine, plus a 2 GB swap file)

```bash
docker compose -f docker-compose.selfhost.yml up -d
```

## 3. HTTPS for the API only (Caddy)

You need a hostname. Either point a subdomain you own (for example `ai.yourdomain.com`) at the IP, or use the free
`ai.<ip-with-dashes>.sslip.io`, which works with no DNS setup. Live: `ai.130-210-18-99.sslip.io`.
Open ports 80/443 in the Oracle security list **before** starting Caddy: Let's Encrypt allows only 5 failed tries per
hostname per hour.

```bash
sudo apt install -y caddy
sudo tee /etc/caddy/Caddyfile >/dev/null <<'EOF'
YOUR-HOSTNAME {
  handle /v1/* {
    reverse_proxy 127.0.0.1:20128
  }
  respond 404
}
EOF
sudo systemctl reload caddy
```
Caddy fetches the HTTPS certificate on its own. Only `/v1/...` is public; the dashboard isn't.

## 4. The dashboard, privately, through an SSH tunnel

On your own computer:
```bash
ssh -L 20128:127.0.0.1:20128 ubuntu@<IP>
```
Then open **http://localhost:20128**:
1. Set the dashboard password in the wizard. It asks for a one-time token: run `docker logs omniroute | grep BOOTSTRAP` on the server.
2. **Providers**: connect Pandora's free accounts (sign up for each with a Pandora email):
   - Google AI Studio (Gemini): aistudio.google.com → API key. Reads screenshots, so put it first.
   - Groq: console.groq.com/keys
   - Cerebras: cloud.cerebras.ai
   - Mistral: console.mistral.ai, Experiment (free) plan
   - GitHub Models: a GitHub token with the "models" permission
   - OpenRouter: openrouter.ai/keys (free models: 50 a day; a one-time $10 top-up raises it to 1,000 a day for good)
   (Cerebras and Mistral now ask for a card or an upgrade: skip them.) GitHub Models has no built-in entry: add it under
   **Add OpenAI Compatible** with base URL `https://models.github.ai/inference`, then add model IDs by hand.
3. **Combos**: create one named **`pandora-free`**, strategy **priority**. Live order: Gemini 3.7 Flash → Gemini 3.1 Flash
   Lite → Groq GPT-OSS 120B → Groq Qwen3.8 27B → GitHub DeepSeek-V3 → GitHub GPT-4.1 mini → OpenRouter Gemma 4 31B /
   Nemotron 3 Super / MiniMax M3.1 Flash (`:free`). Gemini 2.5 is retired for new keys; Gemini 3.8 Flash hangs or 503s
   under load, so it's left out.
4. **API Keys**: create one (Management Access off). Copy it; it goes into Vercel and `.env.local` only.

Check it from your computer:
```bash
curl https://YOUR-HOSTNAME/v1/chat/completions -H "Authorization: Bearer YOUR-OMNIROUTE-KEY" -H "Content-Type: application/json" -d '{"model":"pandora-free","messages":[{"role":"user","content":"Say OK"}]}'
```

## 5. Point Pandora at it (Vercel)

Vercel → project **pandora** → Settings → Environment Variables (Production; add Preview too if you like):

| Name | Value | Type |
|---|---|---|
| `OMNIROUTE_URL` | `https://YOUR-HOSTNAME/v1` | plain |
| `OMNIROUTE_KEY` | the OmniRoute key from step 4 | **Sensitive** |
| `OMNIROUTE_MODEL` | `pandora-free` | plain |

Then **Redeploy**. For local testing, put the same values in `.env.local`. Never add the `NEXT_PUBLIC_` prefix: these
must stay on the server.

## How it behaves

- Everyone gets **60 Pandora AI calls a day** (one call tags up to 10 links, or runs one search). The database counts
  them, and users can't reset their own count.
- Order: a user's own keys (optional, under Settings → Advanced) → Pandora AI (OmniRoute falls through the free
  providers) → manual tagging and search.
- Settings shows "Pandora AI: Included, free · x of 60 today".

## Upkeep

- Free tiers change. If OmniRoute's dashboard shows a provider failing, swap it in the combo; no deploy needed.
- Updates: `cd OmniRoute && git pull && docker compose -f docker-compose.selfhost.yml up -d`
- Back up `OmniRoute/data/` now and then (it holds the encrypted provider keys).

## Moving to the free Ampere VM (in progress)

Mumbai's free Ampere capacity is usually full, so `pandora-ai` retries for us: `~/ampere/try.sh` runs from cron every
5 minutes with the Oracle CLI (`~/.oci`, API key fingerprint `0b:ec:98:…:68`) and launches `pandora-ai-arm`
(VM.Standard.A1.Flex, 1 OCPU, 6 GB, Ubuntu 24.04 aarch64, same subnet and SSH key), then removes its own cron entry.
Progress: `ssh ubuntu@130.210.18.99 tail ~/ampere/log.txt`. The move is automatic too: `~/ampere/migrate.sh` (cron)
installs Docker + OmniRoute on the new VM, stops OmniRoute here, copies `~/OmniRoute/data/` (provider keys and
`server.env`), starts it there, and only after a health check points Caddy here at an SSH tunnel
(`omniroute-tunnel` service, local port 20130). The public URL and Vercel settings stay the same. Any failure restores
the local OmniRoute and Caddy and writes `migrate-failed`. Afterwards the dashboard is
`ssh -L 20128:127.0.0.1:20130 ubuntu@130.210.18.99`.

### Profile-menu service and usage (D-324)

The menu identifies the first working personal connection and its selected model, recognizing supported company prefixes in OpenRouter model IDs. Pandora AI stays on standby while a personal key works. Its shared meter is shown when Pandora is selected.

OpenRouter tier/key usage is fetched only while its menu is open and workspace work is idle, using the owner's stored encrypted key on the server. Only validated tier, spend, remaining key allowance and reported free-model daily request counts reach the client. The fixed GET https://openrouter.ai/api/v1/key endpoint has a five-second timeout, rejects redirects and is rate-limited. Unknown/missing fields remain unavailable; a missing per-key limit is not presented as unlimited account credit. See https://openrouter.ai/docs/api/api-reference/api-keys/get-current-api-key. Other personal connections currently show tier/usage not reported; no ChatGPT/Claude subscription tier is inferred from a normal API key.
