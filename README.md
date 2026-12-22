# Pulse website: how to edit

| To change | Do this |
|---|---|
| Add an issue | Open `/admin.html` on the live site |
| Remove an issue | Delete its entry in `data/issues.json` and its PDF in `issues/` |
| Add Google Form links | Paste each link into `formUrl` in `data/config.json` |
| Contact email | `contactEmail` in `data/config.json` |
| Team members | `data/team.json`. For photos, upload to `assets/` and set `"photo": "assets/name.jpg"` |

To edit on GitHub: open the file, click the pencil icon, change it, then "Commit changes".
Keep the quotation marks and commas as they are.

Preview on your own computer: run `python3 -m http.server` in this folder and open http://localhost:8000.
(Double-clicking index.html will not work.)

## Putting it online (GitHub Pages)
1. With a shared club email, create a GitHub account, then an organization for Pulse.
2. Create a public repository, e.g. `pulse-site`.
3. "Add file" > "Upload files": drag in everything INSIDE this folder, then commit.
4. Settings > Pages > Deploy from a branch > `main`, `/ (root)` > Save.
5. Buy a domain.
6. Settings > Pages > Custom domain: enter it and save (do this before changing DNS).
7. At the domain seller add DNS records (on Cloudflare choose "DNS only"):
   - A records for `@`: 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153
   - CNAME for `www`: `YOUR-ORG.github.io`
8. When it appears (up to 24 hours), tick "Enforce HTTPS".

## Access token for /admin.html
GitHub > your photo > Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate.
Resource owner: the Pulse organization. Repository access: only this site. Permissions: Contents = Read and write.
Each editor makes their own, and never shares it.
