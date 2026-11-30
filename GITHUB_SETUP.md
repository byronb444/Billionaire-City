# Upload BILLIONAIRE CITY to GitHub

## Option A: Upload through the GitHub website (no command line)

1. Extract `billionaire-city-github.zip` on your computer.
2. Sign in at https://github.com.
3. Click the **+** icon in the upper-right corner and choose **New repository**.
4. Enter the repository name: `billionaire-city`.
5. Add a description such as `Open-world business and career simulation game prototype`.
6. Choose **Private** while the project is early, or **Public** if you want everyone to see it.
7. Do not select “Add a README”, “.gitignore”, or a license because those files are already included.
8. Click **Create repository**.
9. On the new repository page, choose **uploading an existing file**.
10. Open the extracted project folder on your computer. Select the files and folders inside it (including `src`, `public`, and `test`) and drag them into the GitHub upload area. Upload the contents of the project folder, not the ZIP file itself.
11. Wait for the upload to finish.
12. In the commit message box, enter `Initial BILLIONAIRE CITY prototype`.
13. Click **Commit changes**.

Your repository should show `README.md`, `package.json`, `src/`, `public/`, `test/`, and the setup documents.

## Option B: Upload with Git (recommended for future updates)

Install Git from https://git-scm.com/downloads if it is not already installed.

Open a terminal in the extracted `billionaire-city` folder and run:

```bash
git init
git add .
git commit -m "Initial BILLIONAIRE CITY prototype"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/billionaire-city.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username. GitHub may ask you to sign in through a browser.

## Updating the project later

After changing files, run:

```bash
git add .
git commit -m "Describe your update"
git push
```

## Verify the upload

Refresh your GitHub repository page. Confirm that the source folders and README appear. Click `README.md` to see the project overview.

## Keep credentials private

Never upload passwords, API keys, private certificates, database backups containing personal data, or `.env` files. The included `.gitignore` excludes common secret and local-data files.
