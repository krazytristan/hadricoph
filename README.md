# HadriCo Boutique Studio Portal

A premium Point of Sale (POS) and Administrative Portal for HadriCo Clothing Shop, built with Next.js 15, Firebase, and Genkit AI.

## 🚀 Ultimate Publishing Guide (Blaze Plan - Free Tier Eligible)

To host your boutique portal publicly, Firebase requires the **Blaze (Pay-as-you-go) Plan**. 

**Note:** For a startup boutique, your monthly bill will typically be **$0.00** because Firebase provides a generous free tier within the Blaze plan. The billing setup is required to enable the modern Next.js 15 App Hosting infrastructure.

### 1. Download Your Project
1.  Look at the top right of the Firebase Studio interface.
2.  Click the **Export/Download** icon (the cloud with the downward arrow).
3.  Extract the ZIP file into a new folder on your computer.

### 2. GitHub Setup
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

### 3. Firebase "Blaze" Setup
1.  Go to the [Firebase Console](https://console.firebase.google.com/).
2.  Click **"Upgrade"** in the bottom left corner to switch to the **Blaze Plan**.
3.  Follow the steps to add a billing method.

### 4. Firebase App Hosting Setup
1.  In the left menu, go to **Build > App Hosting**.
2.  Click **"Get Started"** and connect your GitHub account.
3.  Select your `hadrico-portal` repository.
4.  Choose your settings (Standard Next.js detection) and click **"Finish and Deploy"**.

### 5. Access Your Live Boutique
Firebase will spend 3-5 minutes building your app. Once finished, it will provide a live URL (e.g., `https://hadrico-portal.web.app`).

## 🛠 Features

- **Artisanal Showcase**: Cinematic landing page for public browsing.
- **POS Terminal**: Professional checkout with Cash, Maya, and GCash support.
- **Studio Intelligence**: Real-time analytics and revenue flow.
- **Professional Audits**: Watermarked, print-ready PDF reports with full timestamps.
- **AI Suggestions**: Genkit-powered fashion suggestions based on cart contents.

## 🔒 Security

Access is restricted to authorized credentials stored in your `staffMembers` collection.
- **Master Admin**: `admin@hadrico.ph`
- **Default Password**: `password123` (Staff are forced to change this on first login).
