# Upload BILLIONAIRE CITY to GitHub — Step by Step

## Option A — Web Upload (easiest)

1. Go to [https://github.com](https://github.com) and sign in (or create an account).
2. Click the **+** icon (top right) → **New repository**.
3. Repository name: `billionaire-city`
4. Description: `Global open-world business & career empire simulator`
5. Choose **Public** or **Private**.
6. **Do not** check “Add a README” (we already have one).
7. Click **Create repository**.
8. On the new repo page click **Add file** → **Upload files**.
9. Drag **all files and folders** from the `billionaire-city` folder into the upload area.
10. Commit message: `Initial BILLIONAIRE CITY game prototype`
11. Click **Commit changes**.

Done. Your code is now on GitHub.

---

## Option B — Git Command Line

```bash
# 1. Open a terminal in the billionaire-city folder

# 2. Initialize git (if not already)
git init

# 3. Add everything
git add .

# 4. First commit
git commit -m "Initial BILLIONAIRE CITY game prototype"

# 5. Create the empty repo on GitHub first (via website), then:
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/billionaire-city.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your actual GitHub username.

---

## After Upload — Verify Locally

```bash
npm install
npm test          # should pass all tests
npm start         # open http://localhost:3000
```

---

## Recommended Next Steps

- Keep this repository as the **single source of truth**.
- Create a new branch for every major feature (`git checkout -b feature/trucking-ai`).
- When you are ready for Unreal Engine 5 / multiplayer, open an Issue or Discussion in the same repo so history stays connected.
