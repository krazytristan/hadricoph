# HadriCo Boutique Studio Portal

A premium Point of Sale (POS) and Administrative Portal for HadriCo Clothing Shop, built with Next.js 15, Firebase, and Genkit AI.

## 🚀 Deployment Instructions (Public & Free)

To host your boutique portal publicly on the Firebase Free Tier, follow these exact steps:

### 1. Preparation
Ensure your code is pushed to a **GitHub** repository. This is required for Firebase App Hosting.

### 2. Firebase Setup
1.  Go to the [Firebase Console](https://console.firebase.com/).
2.  Select your project.
3.  Navigate to **Build > App Hosting** in the sidebar.
4.  Click **"Get Started"** and connect your GitHub account.

### 3. Create Backend
1.  Select your GitHub repository and the branch you want to deploy (e.g., `main`).
2.  Give your backend a name (e.g., `hadrico-portal`).
3.  The root directory should be `/`.
4.  Click **"Finish and Deploy"**.

### 4. Public Access
Once the build is complete (usually 3-5 minutes), Firebase will provide a URL like `https://your-app-id.web.app`. You can now access your boutique portal from any device.

## 🛠 Features

- **Artisanal Showcase**: Cinematic landing page for public browsing with SEO optimization.
- **POS Terminal**: Professional checkout with Cash, Maya, and GCash support (including Ref # tracking).
- **Studio Intelligence**: Real-time analytics, revenue flow, and staff performance leaderboards.
- **Professional Audits**: Generate watermarked, print-ready PDF-style reports for Sales, Inventory, and Staff.
- **AI Upsell**: Genkit-powered fashion suggestions based on cart contents to drive higher sales.

## 🔒 Security

Access to management modules is strictly limited to authorized staff.
- **Master Admin**: `admin@hadrico.ph`
- **Staff Registry**: Managed in the "Team Registry" module.
- **Default Password**: New staff use `password123` for their first login and are forced to set a private key.

## 📈 SEO & Performance
The app is configured with `robots.ts` and `sitemap.ts` to ensure your collections are discoverable on Google while keeping private administrative paths hidden.
