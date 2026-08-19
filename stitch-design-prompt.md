# OneLoyal — Stitch Design Prompt

## Project Overview

**Product name:** OneLoyal  
**Type:** Multi-tenant SaaS loyalty platform for B2B companies  
**Purpose:** Helps companies run gift-tier campaigns synced from their ERP systems. Customers access rewards via a magic-link portal (no passwords).

---

## Brand & Design System

**Primary color:** `#19756a` (teal/forest green)  
**Primary dark:** `#145f55`  
**Primary light:** `#eef8f2`  
**Primary border:** `#b8dcc7`  
**Text primary:** `#20201d` (near-black, warm)  
**Text muted:** `#706d64` (warm gray)  
**Border:** `#dfddd2`  
**Card background:** `#fffefa` (warm white)  
**Page background:** `#f6f5f1` (off-white, slightly warm)  
**Border radius:** 8px on inputs/buttons, 12px on cards  
**Font:** Inter (sans-serif)  
**Shadows:** subtle — `0 1px 4px rgba(0,0,0,0.06)` small, `0 4px 16px rgba(0,0,0,0.10)` medium  
**Tone:** Clean, professional, minimal. Warm neutrals, not cold grays.

---

## What to Design

Design the following **5 screens** for OneLoyal:

---

### 1. Admin Login Page

**Layout:** Two-column grid  
- Left panel (420px): Login form on `#fffefa` card background  
  - Logo + "OneLoyal" wordmark (teal)  
  - Headline: "Welcome back"  
  - Subtext: "Sign in to manage your loyalty program"  
  - Email input  
  - Password input  
  - "Sign in" button (full-width, `#19756a` background, white text)  
- Right panel: Decorative area with a subtle metric wall — 2×2 grid of stats cards showing sample data (e.g. "1,240 Active Customers", "38 Campaigns", "94% Claim Rate", "12 Companies")

---

### 2. Admin Dashboard (Main)

**Top nav:** Logo left, Company selector dropdown center, User avatar + logout right  
**Left sidebar:** Icon + label nav links:
- Dashboard (LayoutDashboard icon)
- Customers (Users icon)
- Campaigns (Trophy icon)
- Claims (TicketCheck icon)
- Sales (BarChart3 icon)
- Reports (FileText icon)
- Integrations (PlugZap icon)
- Imports (Upload icon)
- Audit (ShieldCheck icon)

**Main content area:**  
- Page title: "Dashboard"  
- Row of 4 stat cards: Active Customers · Running Campaigns · Pending Claims · Total Sales Volume  
- Section: "Recent Campaigns" — table with columns: Name, Status (badge: Active/Paused/Draft), Start Date, Customers Enrolled, Claims  
- Section: "Close to Next Tier" — table showing customers near next gift tier with progress bars

---

### 3. Campaign Detail Page

**Breadcrumb:** Dashboard > Campaigns > Summer Bonus 2025  
**Page header:** Campaign name + Status badge (green "Active") + action buttons (Pause, Edit, Delete)  
**Two-column layout:**  
- Left (2/3): 
  - Campaign info card: Date range, description, ERP source (MoySklad)  
  - Enrolled customers table: Name, Phone, Sales Volume, Current Tier, Progress bar to next tier  
- Right (1/3):
  - Gift Tiers card: list of tiers (Bronze/Silver/Gold) with threshold amounts and gift descriptions  
  - Sync Status card: Last sync time, status indicator (green dot = healthy), "Sync Now" button

---

### 4. Customer Portal — Home (Mobile-first)

**This is the end-customer facing portal, accessed via magic link on mobile.**

**Top nav (mobile):** OneLoyal logo left + hamburger menu right  
**Greeting section:** "Hello, Alisher 👋" + company name badge  
**Active Campaigns section:**  
- Cards for each campaign showing:
  - Campaign name
  - Current tier badge (e.g. "Silver Tier")
  - Progress bar: "₸ 340,000 / ₸ 500,000 to Gold"
  - "View Details" button  
**Bottom nav bar (mobile):** Home · Rewards · Claims (icons + labels)

---

### 5. Customer Portal — Reward Claims Page (Mobile)

**Header:** "My Claims" + back arrow  
**Claims list:** Each item is a card:
  - Gift name (e.g. "Wireless Headphones")
  - Campaign name
  - Status badge: Pending (yellow) / Approved (green) / Rejected (red)
  - Date claimed
  - If pending: "Cancel" button  
**Empty state:** Trophy icon + "No claims yet" + "Browse Campaigns" button

---

## Additional Notes for Stitch

- Use **warm, muted tones** throughout — avoid cold blues or stark whites
- The admin app should feel **data-dense but not cluttered** — tables are a primary UI pattern
- The customer portal should feel **friendly and mobile-native** — large touch targets, bottom nav
- Status badges: use colored dot + label pattern (green = active, yellow = pending, gray = paused, red = error)
- Progress bars should use `#19756a` fill on `#eef8f2` track
- All buttons: rounded (8px), with hover state slightly darker
- Icons: Lucide icon set style (thin stroke, clean)
- The overall aesthetic is **modern minimal SaaS** — think Linear, Vercel, or Notion in terms of polish level, but warmer in color temperature
