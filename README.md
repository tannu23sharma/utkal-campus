# Utkal Campus — Frontend Web App

React + Tailwind CSS web interface for **Utkal Campus**, built for students of Utkal University (Vani Vihar, Bhubaneswar).

## Tech Stack
* **React 19** + **Vite**
* **Tailwind CSS v4** (with persistent Light & Dark mode)
* **React Router** (Protected routes + Google onboarding redirect)
* **Axios** (with automatic JWT request interceptor)
* **@react-oauth/google** (Google Sign-In integration)

## Features Implemented
* **Authentication & Onboarding:** Login, Registration, Google OAuth button, and post-Google profile completion (`Full Name`, `Department`, `Semester 1–10`).
* **Campus Feed:** Global vs. Department feed switcher, category tabs (`All`, `Announcements`, `Questions`, `Lost & Found`), live keyword search, date filters (`All Time`, `Past Week`, `Past Month`), inline post editing, Lost & Found photo previews + resolution toggle, likes, and nested comment chains (`Replier -> Target`).
* **Resources Vault:** Top search bar, filters across all 33 Utkal University departments/programmes, document types (`PYQ`, `Notes`, `Syllabus`), and semesters (`1–10`).
* **Notifications & Profile:** Navbar notification bell with unread count badge, editable student profile with unique `UTK-XXXXXX` Campus ID, personal post/upload history, and Dark Mode toggle.

---

## Local Setup Guide

### 1. Prerequisites
* **Node.js 18+** and **npm**
* Backend API running locally on **`http://localhost:8080`**

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
1. Copy `.env.example` to `.env` in the root of the frontend folder:
```bash
cp .env.example .env
```
2. Add your Google OAuth Client ID (must match `google.client-id` in the backend):
```env
VITE_GOOGLE_CLIENT_ID=YOUR_GOOGLE_CLIENT_https://googleusercontent.com
```

### 4. Start the Development Server
```bash
npm run dev
```
Open **`http://localhost:5173`** in your browser. *(Make sure `http://localhost:5173` is listed under **Authorized JavaScript origins** in Google Cloud Console.)*
