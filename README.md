# HadriCo Boutique Studio Portal

A premium Point of Sale (POS) and Administrative Portal for HadriCo Clothing Shop, built with Next.js 15, Firebase, and Genkit AI.

## 🚀 Deployment Instructions

To access your boutique portal publicly for free, follow these steps:

1. **Connect to GitHub**: Ensure your code is pushed to a GitHub repository.
2. **Firebase Console**: Go to the [Firebase Console](https://console.firebase.google.com/).
3. **App Hosting**: Select "App Hosting" from the build menu and click "Get Started".
4. **Connect Repo**: Select your GitHub repository and branch.
5. **Configure**: Firebase will automatically detect your Next.js app. The settings in `apphosting.yaml` will ensure you stay within the free tier.
6. **Deploy**: Click "Finish and Deploy". Once finished, you will receive a public `.web.app` or `.firebaseapp.com` URL.

## 🛠 Features

- **Artisanal Showcase**: Cinematic landing page for public browsing.
- **POS Terminal**: Professional checkout with Cash, Maya, and GCash support.
- **Studio Intelligence**: Real-time analytics, daily traffic graphs, and financial KPIs.
- **Generate Reports**: Print-ready, watermarked audits for Sales, Inventory, and Staff.
- **AI Upsell**: Genkit-powered fashion suggestions based on cart contents.

## 🔒 Security

Access to the management portal is restricted to authorized staff members stored in the `staffMembers` Firestore collection. The Master Admin account is `admin@hadrico.ph`.
