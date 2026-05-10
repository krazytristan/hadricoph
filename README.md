# HadriCo Boutique Studio Portal

A premium Point of Sale (POS) and Administrative Portal for HadriCo Clothing Shop, built with Next.js 15, Firebase, and Genkit AI.

## 🚀 Ultimate Publishing Guide (Firebase Free Tier)

To host your boutique portal publicly and for free, follow these exact steps:

### 1. Download Your Project
1.  Click the **"Export"** or **"Download"** button in the top right of the Firebase Studio interface.
2.  Save the ZIP file to your computer and extract it into a new folder.

### 2. GitHub Setup (Required for App Hosting)
1.  Create a new **Private** repository on [GitHub](https://github.com/) named `hadrico-portal`.
2.  Open a terminal (command prompt) in your extracted project folder.
3.  Run these commands:
    ```bash
    git init
    git add .
    git commit -m "Launch HadriCo Studio Portal"
    git branch -M main
    git remote add origin https://github.com/YOUR_USERNAME/hadrico-portal.git
    git push -u origin main
    ```

### 3. Firebase App Hosting Setup
1.  Go to the [Firebase Console](https://console.firebase.com/).
2.  Select your project.
3.  In the left menu, go to **Build > App Hosting**.
4.  Click **"Get Started"** and connect your GitHub account.
5.  Select your `hadrico-portal` repository and click **Next**.
6.  Set the Root Directory to `/` and click **Next**.
7.  Click **"Finish and Deploy"**.

### 4. Access Your Live Boutique
Firebase will spend 3-5 minutes building your app. Once finished, it will provide a live URL (e.g., `https://hadrico-portal.web.app`).

## 🛠 Features

- **Artisanal Showcase**: Cinematic landing page for public browsing.
- **POS Terminal**: Professional checkout with Cash, Maya, and GCash support.
- **Studio Intelligence**: Real-time analytics and revenue flow.
- **Professional Audits**: Generate watermarked, print-ready PDF reports for Transactions and Inventory.
- **AI Suggestions**: Genkit-powered fashion cross-sells based on cart contents.

## 🔒 Security

Access is restricted to authorized credentials stored in your `staffMembers` collection.
- **Master Admin**: `admin@hadrico.ph`
- **Default Password**: `password123` (Staff are forced to change this on first login).
