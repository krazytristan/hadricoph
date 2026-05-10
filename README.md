# HadriCo Boutique Studio Portal

A premium Point of Sale (POS) and Administrative Portal for HadriCo Clothing Shop, built with Next.js 15, Firebase, and Genkit AI.

## 🚀 Full Deployment Instructions (Public & Free Tier)

To host your boutique portal publicly on the Firebase Free Tier, follow these exact steps:

### 1. Export Your Project
1.  In the Firebase Studio interface, click the **"Export"** or **"Download"** button.
2.  Save the ZIP file to your computer and extract it into a new folder.

### 2. Prepare Your GitHub Repository
1.  Go to [GitHub](https://github.com/) and create a new **Private** repository named `hadrico-portal`.
2.  Open a terminal (command prompt) in your project folder.
3.  Initialize Git and push your code:
    ```bash
    git init
    git add .
    git commit -m "Initial boutique portal launch"
    git branch -M main
    git remote add origin https://github.com/YOUR_USERNAME/hadrico-portal.git
    git push -u origin main
    ```

### 3. Firebase Console Setup
1.  Go to the [Firebase Console](https://console.firebase.com/).
2.  Select your boutique project.
3.  Navigate to **Build > App Hosting** in the sidebar.
4.  Click **"Get Started"** and connect your GitHub account.

### 4. Create Your Backend
1.  Select your `hadrico-portal` repository and the `main` branch.
2.  Leave the root directory as `/`.
3.  Click **"Finish and Deploy"**.

### 5. Access Your Portal
Once the build completes (usually 3-5 minutes), Firebase will provide a live URL like `https://hadrico-portal.web.app`. Your boutique is now live!

## 🛠 Features

- **Artisanal Showcase**: Cinematic landing page for public browsing with SEO optimization.
- **POS Terminal**: Professional checkout with Cash, Maya, and GCash support (including Ref # tracking).
- **Studio Intelligence**: Real-time analytics, revenue flow, and staff performance leaderboards.
- **Professional Audits**: Generate watermarked, print-ready PDF-style reports for Transactions, Inventory, and Staff.
- **AI Upsell**: Genkit-powered fashion suggestions based on cart contents.

## 🔒 Security

Access to management modules is strictly limited to authorized staff.
- **Master Admin**: `admin@hadrico.ph`
- **Default Password**: New staff use `password123` for their first login and are forced to set a private secret key.

## 📈 SEO & Performance
The app is configured with `robots.ts` and `sitemap.ts` to ensure your collections are discoverable on Google while keeping private administrative paths hidden.
