# HadriCo Ph | Premium E-Commerce & Retail Management

A unified, artisanal commerce platform for HadriCo Clothing Ph, built with Next.js 15, Firebase, and Genkit AI.

## 🚀 Deployment Guide (Production Launch)

To deploy your boutique portal to a live URL, follow these exact steps:

### 1. Initialize Git Repository
If you haven't already, link your project to GitHub:
```bash
git init
git add .
git commit -m "Production Launch: HadriCo Ph"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/hadrico-ph.git
git push -u origin main
```

### 2. Firebase App Hosting Configuration
1. Go to the [Firebase Console](https://console.firebase.google.com/).
2. Select your project: **studio-7334587575**.
3. Ensure you are on the **Blaze Plan** (Required for App Hosting, though free tier usage applies).
4. Navigate to **Build > App Hosting**.
5. Click **"Get Started"** and connect your GitHub repository.
6. Select the `hadrico-ph` repository and the `main` branch.
7. Firebase will automatically detect the Next.js framework and begin the build process.

### 3. Domain & SSL
Once the build completes, Firebase will provide a `.web.app` subdomain. You can map your custom `hadrico.ph` domain within the App Hosting settings.

---

## 🛠 Project Features

- **Editorial Storefront**: High-fidelity, cinematic shopping experience.
- **Unified Inventory**: Single database for both Online and POS sales.
- **Boutique POS**: Fast-checkout terminal with digital reference tracking.
- **Archival Audits**: Verified PDF reporting with 11px professional typography.
- **AI Stylist**: Intelligent upsell suggestions powered by Google Gemini.

## 🔒 Administrative Access

- **Root Admin**: `admin@hadrico.ph`
- **Default Key**: `password123` (Reset required on first login).

## 📄 Operational Standards

- **Typography**: 11px Legibility Standard for all audit records.
- **Design System**: Charcoal (#111111) & Professional Gold (#B38B1D).
- **Corner Radius**: 2rem "Boutique Radius" for soft-minimal aesthetics.