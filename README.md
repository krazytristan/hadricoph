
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

### 3. Firebase Console Configuration (CRITICAL)
1.  Go to the [Firebase Console](https://console.firebase.google.com/).
2.  **Enable Billing**: Click **"Upgrade"** in the bottom left to switch to the **Blaze Plan**.
3.  **Enable Auth**: Go to **Authentication > Sign-in method** and enable the **Email/Password** provider.
4.  **Enable App Hosting**: Go to **Build > App Hosting**, click **"Get Started"**, and connect your GitHub repository.

### 4. Access Your Live Boutique
Firebase will build your app and provide a live URL (e.g., `https://hadrico-portal.web.app`).

## 🛠 Features

- **Artisanal Showcase**: Cinematic landing page for public browsing.
- **POS Terminal**: Professional checkout with Cash, Maya, and GCash support.
- **Studio Intelligence**: Real-time analytics and revenue flow.
- **Professional Audits**: Watermarked, print-ready PDF reports with full timestamps.

## 🔒 Security

Access is restricted to authorized credentials stored in your `staffMembers` collection.
- **Master Admin**: `admin@hadrico.ph`
- **Default Password**: `password123` (Staff are forced to change this on first login).
