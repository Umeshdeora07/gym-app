# Gymora: gym software for India

Gymora helps a gym keep its members. It shows the owner who has stopped coming, whose plan is ending and who asked about joining, and lets them call, send a WhatsApp message or renew in one tap. Each member gets their own app from a link: a QR pass for check-in, their plan dates, prices, a button to pay the gym by UPI, a goal calculator, and a refer-a-friend reward.

It is one website with three parts:

| Part | Address | Who uses it |
| --- | --- | --- |
| **Website** | `index.html` (or `#home`) | Anyone. Explains Gymora, with a savings calculator, pricing (₹999 a month) and questions. |
| **Gym app** | `#owner` | The gym owner or front desk, on a phone or laptop. |
| **Member app** | the member's personal link (`#pass=…`) | Each member, on their own phone. Nothing to install. |

## How it works, step by step

1. **The owner sets up the gym** (about two minutes): gym name, area, phone, opening hours, plans and prices, and optionally a UPI ID and a 4-digit PIN.
2. **The owner adds members**: name, mobile number, plan and start date, and the payment if they paid. Existing members can be added with the date their current plan started.
3. **Each member gets a personal link** on WhatsApp ("Send app link"). The link opens their member app. The phone remembers it, so they can add it to the home screen like an app.
4. **Check-in at the desk**: the member shows the QR pass in their app. The owner scans it with the gym phone's camera, and Gymora checks them in. Or the owner types the name, phone or member ID on the Today screen.
5. **Every morning, Today shows the work** for the day:
   - **Call these members**: no visit for 10+ days.
   - **Renewals due**: plans ending in the next 7 days, or ended in the last 30.
   - **Free trials today** and **Reply to enquiries**.
   - **Birthdays this week.**
   Each row has Call, WhatsApp (with the message already written) and Done.
6. **Getting paid**: the owner records cash, UPI, card or bank payments. For UPI, Gymora shows a QR with the amount filled in. Members can also pay from their app with GPay, PhonePe, Paytm or any UPI app. The money goes straight to the gym's own UPI account; Gymora never touches it.
7. **Money** shows what came in each month, split by cash and UPI, with the last 6 months and a spreadsheet download.

## What the owner can change (Settings)

Everything important is editable from **Settings**, with no code:

- **Gym details**: name, area, phone, UPI ID, opening hours.
- **Plans and prices**: add, edit, delete, or switch a plan off. Members already on a plan keep their dates. A new price applies from their next renewal.
- **Extras you sell**: personal training, diet plans, supplements and more, with a price per month, per session or one time. Members see the ones switched on in the Extras tab of their app.
- **Reminders and rules**: after how many days without a visit to call someone, how many days before the end of a plan to remind them, and how many pause days a member gets each year.
- **Refer a friend**: how many free days the member who referred gets, and how many the friend who joins gets. Both are 7 days to start with. Set 0 to give none.
- **WhatsApp messages**: change every message (missed visits, renewal, welcome, receipt, trial, birthday, referral thank-you…) to your own words or to Hindi, with a live preview.
- **PIN lock**, **Backup and restore**, and **Start again**.

## Other features

- **Enquiries and free trials**: add walk-ins and calls, reply on WhatsApp, book a trial, then mark them **Joined** (the add-member form opens already filled in) or **Not interested**.
- **Pause a plan**: for a member who is travelling or unwell. The end date moves forward by the same number of days. Members can ask for a pause from their app.
- **Member profile**: plan, dates, visits, payments, notes, birthday, goal and referrals, with Check in, Renew, WhatsApp and Call buttons.
- **Goal calculator**: a member picks a goal (lose weight, build muscle or stay fit) and enters their age, height, weight, target and how much they exercise. Gymora shows how many calories to eat each day, with protein, carbs and fat, water, steps, how often to train, and the date they can reach their target at a safe pace. It also shows their BMI and the healthy weight for their height. It won't set a weight-loss target below a healthy weight, and it won't cut calories below a safe minimum (1,500 kcal a day for men, 1,200 for women); the goal just takes longer. Trainers can make the plan from a member's profile or an enquiry (**Goal plan**) and send it on WhatsApp. A member's plan then appears in their app, and an enquiry's plan moves to their profile when they join. Calories use the Mifflin-St Jeor formula, and BMI uses the ranges for Asian adults.
- **Refer a friend**: members invite friends from their app. When a friend joins, choose **Referred by a member?** in the add-member form (or pick the member when you add the enquiry). Both get their free days added to their plan straight away, and Gymora offers a thank-you message to send the member on WhatsApp. The profile shows who referred whom.
- **Undo**: check-ins and "Done" can be undone from the message at the bottom of the screen.
- **Member app**: QR pass, plan dates, renew with any plan (longer plans show the saving), extras shop, a **My goal** tab with their daily plan and progress, a weight tracker, gym hours with "Open now", call or WhatsApp the gym, and refer a friend for free days.
- **Example gym**: "See an example gym" on the website opens a gym full of sample members, so anyone can try every screen. It never replaces a real gym's data.

## How each person gets to it once it's live

Put these files on any web host (see below). Say the address is `https://gymora.in`.

| Person | What they open | What they need |
| --- | --- | --- |
| **Anyone** | `https://gymora.in` | Nothing. It's the website. |
| **Gym owner** | `https://gymora.in/#owner` on the gym's phone or laptop | Set up once. Then add it to the home screen. Use the PIN if staff can see the device. |
| **Member** | Their personal link, sent by the gym on WhatsApp | Nothing to install or sign up for. |

## Important: what works today, and what needs a server

**Works today, for real:**
- Setup, members, check-ins, renewals, extras, enquiries, trials, pauses, money, settings, messages, PIN, backup and restore.
- The goal calculator and refer-a-friend rewards.
- UPI payment links and QR codes that open real UPI apps and pay the gym's real UPI ID.
- WhatsApp buttons that open the member's chat with the message written. The owner presses Send.
- Member links and QR check-in.

**Limits of this version (no server yet):**
- **Data lives in one browser on one device.** The gym's data is saved in the browser of the phone or laptop that set it up. Another device won't see it. Download a backup every week (Settings → Backup); restore it to move to a new device.
- **A member's link is a snapshot.** It shows the plan dates and prices from when it was sent. After a renewal or a price change, send the link again (the profile has a "Send app link" button).
- **Payments are confirmed by people.** When a member pays by UPI, they tap "I've paid, tell the gym". The owner checks the money arrived and records it.
- **Messages are sent by hand.** WhatsApp opens with the message ready; nothing is sent automatically.
- **A member's own goal and weigh-ins stay on their phone.** The gym doesn't see them. A goal plan the gym makes is sent in the member's link.
- **The ₹999 fee isn't collected yet.** The website shows one plan, ₹999 a month for one gym with every feature, but there is no sign-up payment or monthly billing in the app. Add it with the online database below (for example Razorpay Subscriptions or UPI AutoPay).

### Next step: an online database

To let the owner, staff and members all see the same live data on any device, connect a database such as **Supabase** (free to start):

1. **Database and logins** (Supabase): owner and staff sign in with a phone number and OTP; members sign in from their link. Replace the save and load functions in `js/store.js` with Supabase calls.
2. **Domain and hosting**: a name like `gymora.in` (a few hundred rupees a year) on free hosting such as GitHub Pages, Netlify or Vercel.
3. **Later**:
   - **Razorpay** for automatic payment confirmation and UPI AutoPay renewals, and to charge gyms the ₹999 monthly fee.
   - **WhatsApp Business API** for automatic reminders.
   - **GST invoices** and multi-branch support.

## Open it on your computer

Double-click `index.html`. It opens in your browser. Nothing needs to be installed.

Or serve the folder with any static web server, for example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Put it online

The folder is a plain static website, so any static host works:

- **GitHub Pages**: in the repository's Settings → Pages, choose the branch and the root folder. (`.nojekyll` is already included.)
- **Netlify** or **Vercel**: drag the folder in, or connect the repository.

## Files

```
index.html            page shell and top bar
css/style.css         all styles and animations
js/store.js           the gym's data and every action (setup, members, check-in, payments, enquiries, settings, backup)
js/ui.js              shared parts: icons, messages, pop-ups, QR codes, WhatsApp message box, charts
js/goal.js            the goal calculator, used by the member app and the gym app
js/home.js            the website
js/owner.js           the gym app (Today, Members, Enquiries, Money, Settings)
js/member.js          the member app
js/main.js            opens the right part for the address (#home, #owner, #member, #pass=…, #in=…)
js/vendor/qrcode.js   QR code library (MIT license)
```

Default plans, extras and rules for a new gym are at the top of `js/store.js` (`DEFAULT_PLANS`, `DEFAULT_ADDONS`, `DEFAULT_RULES`). Each gym changes its own in Settings.

## Credits

- QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT license. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- Fonts: Archivo and Inter from Google Fonts. Offline, the page uses the device's own fonts.
- Icons are drawn in `js/ui.js`.
