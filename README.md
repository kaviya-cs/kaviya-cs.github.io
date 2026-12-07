# Kaviya Sri — Portfolio

Plain HTML, CSS and JavaScript. No build step, no frameworks, no npm packages.
Works on GitHub Pages as-is.

```
index.html   page structure (same sections as the original site)
styles.css   original styles, refined + new sections
data.js      ALL project, certificate and photo content — edit this
script.js    navigation, reveals, case studies, gallery, contact
cloth.js     hero silk (WebGL + Verlet physics)
shatter.js   glass pane over Projects: click it and it shatters in 3D (with sound)
images/      your photos, screenshots and certificates
```

## Preview locally

Open `index.html` in a browser, or in VS Code right-click → "Open with Live Server".
Locally, any unfinished content shows as a **yellow TODO note**. On the live site those notes are hidden automatically.

## Images to add

| File | What |
|---|---|
| `images/profile.png` | Hero photo (already used by your old site) |
| `images/projects/flexiwise-1.png`, `flexiwise-2.png` | FlexiWise screenshots |
| `images/projects/healthcare-1.png`, `healthcare-2.png` | Healthcare PWA screenshots |
| `images/projects/sentinel-1.png` | ANEXT Sentinel (screenshot or pitch slide) |
| `images/projects/pawmate-1.png` | PawMate |
| `images/projects/vision-1.png` | Vision Screening Station |
| `images/certs/antspark.jpg`, `stempowered.jpg`, `ai-ready-asean.jpg`, `uws-stem.jpg` | Certificates |
| `images/glass-art.jpg` | Picture on the left of the "Let's talk" contact popup |
| `resume.pdf` (root folder) | Optional. A "Resume" row appears in Contact automatically |

Keep each image under ~300 KB (squoosh.app works well). The first image in each project's list
is the cover; extra ones appear as screenshots inside the case study.
**Remove your phone number from the resume PDF before uploading it to a public site.**

## Deploy to GitHub Pages (PowerShell)

1. On GitHub, create an empty **public** repo named `kaviya-cs.github.io`.
2. In PowerShell, inside this folder:

```powershell
git init
git add .
git commit -m "Portfolio v2: silk hero, glass reveal, case studies"
git branch -M main
git remote add origin https://github.com/kaviya-cs/kaviya-cs.github.io.git
git push -u origin main
```

3. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
4. After 1–2 minutes the site is live at **https://kaviya-cs.github.io**.

To update later:

```powershell
git add .
git commit -m "Add project screenshots"
git push
```

## Credits

- Cloth physics follows Thomas Jakobsen, *Advanced Character Physics* (2001): Verlet integration
  with constraints solved by relaxation. Written from scratch for this site.
- Glass fracture: radial rays crossed by irregular rings, a common technique for procedural glass
  cracks. Written from scratch for this site.
- Fonts: Space Grotesk and DM Sans via Google Fonts (same as the original site).
