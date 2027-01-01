# Deploying to the VM

Two images are built by `.github/workflows/deploy.yml` (push to `main`) and pushed to GHCR: the app and the collaboration service (`collab/`, live editing).
The VM pulls them every 5 minutes (`kf-update.timer` runs `update.sh`); if either health check fails, both roll back to the previous images.
Caddy routes `/collab*` (WebSocket) to the collaboration service and answers `/internal/*` with 404: that API is for the two services on the Docker network only.

## One-time VM setup (Ubuntu 24.04, 1 GB RAM)
```sh
# ssh: key-only (PasswordAuthentication no) + fail2ban
sudo apt-get install -y fail2ban
printf '[sshd]
enabled = true
maxretry = 5
bantime = 1h
' | sudo tee /etc/fail2ban/jail.d/sshd.local
sudo systemctl enable --now fail2ban
# swap
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
# docker
curl -fsSL https://get.docker.com | sudo sh && sudo usermod -aG docker azureuser   # then log out and in
# files
mkdir -p ~/kf     # copy deploy/docker-compose.yml, Caddyfile, update.sh here, then: chmod +x ~/kf/update.sh
sudo cp kf-update.service kf-update.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now kf-update.timer
```

## ~/kf/.env (chmod 600, never in git)
- `SPRING_DATA_MONGODB_URI` : Atlas URI ending in the NEW database name, e.g. `.../knowledgeforge_v1?retryWrites=true&w=majority`
- Atlas user for the app (`kfapp`): roles `readWrite` + `dbAdmin` on `knowledgeforge_v1` only. `readWrite` alone fails: `SchemaSetup` runs `collMod` (validators) and creates the search index, which need `dbAdmin`. Use an alphanumeric password (no URL-encoding needed).
- `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY` : only if the AI assistant is used
- `COLLAB_SECRET` : shared by the app and the collaboration service (tickets and the internal API). At least 32 random characters, e.g. `openssl rand -hex 32`. Without it live editing is off (the ticket endpoint answers 503).
- `APP_ORIGIN` : the site's own origin, `https://knowledgeforge-lrs.eastasia.cloudapp.azure.com`; the collaboration service refuses WebSockets from any other page.
- `KF_PUBLIC_URL` : optional, the public address used in `robots.txt` and `sitemap.xml`; defaults to `https://knowledgeforge-lrs.eastasia.cloudapp.azure.com`.
- Copy the new `docker-compose.yml`, `Caddyfile` and `update.sh` when they change (the collab service and route came with live editing).

## Google sign-in (optional)
Without these two values the "Continue with Google" button stays hidden.
1. In [Google Cloud Console](https://console.cloud.google.com/auth/overview), make a project and set up the Google Auth Platform: app name Kenning, audience External. On the Branding page fill in the home page (`/`), privacy policy (`/privacy`) and terms (`/terms`) links on the site's address. The authorised domain is the main domain only (`azure.com` here, not the full host name). Then publish the app, or only listed test users can sign in. The app asks only for name and email. Google may show a "requires verification" banner after publishing; sign-in works without submitting for it.
2. Clients > Create client > Web application, with these authorised redirect URIs:
   - `https://knowledgeforge-lrs.eastasia.cloudapp.azure.com/login/oauth2/code/google`
   - `http://localhost:8080/login/oauth2/code/google` (local runs)
3. Put `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `~/kf/.env`, then `cd ~/kf && docker compose up -d app`.

Someone whose email already has a password account logs in with that password once to connect Google: registering does not verify emails, so the address alone is not proof.

## Backup secrets (GitHub > repo > Settings > Secrets and variables > Actions)
- `BACKUP_MONGODB_URI` : URI of the new database with a user that can authenticate (the `kfapp` user works; a separate `read` user on `knowledgeforge_v1` is cleaner). Update it whenever that password changes.
- `AGE_PUBLIC_KEY` : `age-keygen -o kf-backup.key` locally; paste the `age1...` public key. Keep the key file offline.
Restore: `age -d -i kf-backup.key kf-DATE.archive.age > kf.archive`, then `mongorestore --uri=... --gzip --archive=kf.archive`.

## Demo account (optional)
The landing page's "Try the live demo" links open `/app/login?demo=1`, which fills in a shared demo login. Both values are build-time and end up in the public JavaScript bundle, so use an account made only for the demo.
1. Register the account in the app (for example `demo@<your domain>` with a long random password) and give it a team with a few sample pages and a board.
2. In GitHub > repo > Settings > Secrets and variables > Actions, add the variable `VITE_DEMO_EMAIL` and the secret `VITE_DEMO_PASSWORD`. `deploy.yml` passes both to the image build as build args.
3. The next push to `main` builds with them: Vite pre-fills the login, and Maven (profile `demo`, active when `VITE_DEMO_EMAIL` is set) writes `<meta name="kenning-demo" content="on">` into `landing.html` so the demo links show. Without them the links stay hidden.
Local build with a demo: `VITE_DEMO_EMAIL=... VITE_DEMO_PASSWORD=... ./mvnw package`.

## Uptime monitor
Create a free HTTPS monitor (for example UptimeRobot, 5-minute interval) on
`https://knowledgeforge-lrs.eastasia.cloudapp.azure.com/actuator/health`, keyword `UP`, with e-mail alerts.
