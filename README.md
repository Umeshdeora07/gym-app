# Gymzaro: gym software for India

Gymzaro helps a gym keep its members. It shows the owner who has stopped coming, whose plan is ending, who still owes money and who asked about joining, and lets them call, send a WhatsApp message, collect or renew in one tap. Every gym gets its own check-in QR: members scan it with their Gymzaro app to check in, with no one needed at the desk. Each member gets their own app from a link: Scan to check in, their plan dates and prices, UPI payments to the gym, a workout plan with streaks and badges, a goal calculator with a sample Indian diet, and a refer-a-friend reward.

It is one website with four parts, and an admin page for Gymzaro itself:

| Part | Address | Who uses it |
| --- | --- | --- |
| **Website** | `index.html` (or `#home`) | Anyone. Explains Gymzaro, with a savings calculator, pricing (7 days free, then ₹999 a month, less for 6 or 12 months), questions and an email for help. |
| **Gym app** | `#owner` | The gym owner or front desk, on a phone or laptop. |
| **Member app** | the member's personal link (`#pass=…`) | Each member, on their own phone. Nothing to install. |
| **Gym page** | the gym's page link (`#gym=…`) | Anyone the gym shares it with: plans, prices, timings, classes and a form to ask about joining (or to book a free trial, if the gym offers them). |
| **Admin page** | `admin.html` | Only you, Gymzaro's owner: confirm gyms' payments for Gymzaro and add time to their plans (see "Get paid by gyms"). |

Everything is in simple English, and every part works on a phone.

Gymzaro was called Gymora until December 2026. A phone or laptop that used it under the old name keeps everything: the first time Gymzaro opens there, the gym's data, the member's app and photos, the online sign-in and screen settings move to the new name. Backups made before the change still restore.

## How it works, step by step

1. **The owner sets up the gym** (about two minutes): gym name, area, the gym's WhatsApp number, opening hours, plans and prices, and optionally a UPI ID and a 4-digit PIN. Opening hours can be one timing for the whole day, separate **morning and evening** timings (for example 5:30 to 11 am and 4 to 10:30 pm), or **open 24 hours**. On Sunday the gym can keep the same timings, open only in the morning, or stay closed. At the end, Gymzaro shows **the gym's own check-in QR**, made for it there and then. No two gyms get the same one.
2. **The owner adds members**: name, mobile number, plan and start date, and the payment if they paid. If they paid only part, Gymzaro remembers the rest as **money to collect**.
3. **Each member gets a personal link** on WhatsApp ("Send app link"). The link opens their member app. They can add it to their home screen like an app.
4. **Check-in with the gym's QR**: every gym gets its own check-in QR when it is set up, different from every other gym's. The QR is on the owner's **Today** screen, under **Check in a member** (tap it to show it big), and in Settings → Check-in QR. The owner prints the QR poster and puts it up at the entrance, or shows the QR on the phone at the desk. A member opens their Gymzaro app, taps **Scan to check in** and points the camera at the poster. The visit shows on the gym's phone within a minute, with a message like "Rahul checked in with the QR". No one needs to be at the desk. (This needs Gymzaro online, below. It's free to start.)
   - No internet on the member's phone? The check-in is saved and sent as soon as it's back online.
   - Camera blocked? The member can take a photo of the QR instead.
   - A new person who scans the poster with their phone's camera sees the gym's page: plans, prices, timings and **Join this gym**, with a note telling members to check in from their app. The gym's phone keeps that page in Gymzaro online while QR check-in is on, and sends it again when the prices change.
   - When a member's plan ends, their app locks. It shows "Your plan has ended", the gym's plans and prices with **Pay**, and **Ask for my new link**. Scanning the QR checks no one in until they renew. Once the gym records the payment, the receipt's new app link opens the app again, with the member's workouts and progress still there. In the app on a home screen (an iPhone keeps it apart from the browser), the member can paste the new link into the lock screen instead. At the desk, the owner can still check them in anyway.
   - The desk can still check people in: scan the member's pass with the gym phone, or type the name, phone or member ID on the Today screen. If the member owes money or has personal training sessions, the desk sees it at check-in.
5. **Every morning, Today shows the work** for the day:
   - **Call these members**: no visit for 10+ days.
   - **Renewals due**: plans ending in the next 7 days, or ended in the last 30.
   - **Money to collect**: part payments still owed.
   - **Personal training today** and **training packs finished**.
   - **Reply to enquiries**, **Free trials today** (only for gyms that offer trials) and **Birthdays this week**.
   - **When you have time**: invite old members back, ask regulars for a Google review, and thank the most regular members.

   Each row has Call, WhatsApp (with the message already written) and Done.
6. **Getting paid**: the owner records cash, UPI, card or bank payments. For UPI, the owner can show the gym's own UPI QR (the one uploaded in Settings) for the member to scan. Members can also pay from their app, in the ways the gym chooses in Settings: a UPI app (GPay, PhonePe, Paytm or any other), the gym's own QR, a bank transfer, or at the desk. The money goes straight to the gym; Gymzaro never touches it.
   - **Bills (PDF)**: after a payment, **Send bill (PDF)** makes a one-page A4 bill with its own number, made from the gym's name and counting up (SF-0001, SF-0002…). It shows the member, what they paid for, the plan dates, the amount (also in words), how it was paid, any balance still due and until when the plan is valid. Press **Share bill** and choose WhatsApp and the member's chat, or **Download** it. Any older payment can send its bill too: tap it on the member's profile or in Money. A payment keeps its number, payments collected together share one bill, and numbers never go back, even after a backup is restored. There is no GST on bills: a bill only shows GST when the business has a GST number.
7. **Money** shows what came in each month, what went out (rent, salaries, bills and other expenses), what's left, the money still to collect, and each trainer's share of personal training. Any month downloads as a spreadsheet.

## What the owner can change (Settings)

Everything important is editable from **Settings**, with no code:

- **Gym details**: name, area, WhatsApp number, opening hours (one timing, morning and evening, or 24 hours, and what happens on Sunday) and the gym's Google review link.
- **How members pay you**: the gym's UPI ID, and a switch for each way members can pay: a UPI app, **your QR code**, a bank transfer (account holder's name, account number, IFSC and bank) and cash or card at the desk. Members see only the ways that are switched on, the next time they get their link.
  - **Your QR code** is the gym's own UPI QR: the owner presses **Upload your QR** and chooses a photo or screenshot of the QR from PhonePe, Google Pay, Paytm or the bank. Gymzaro reads it, shows the name and UPI ID in it, and fills in the UPI ID above from it. A QR that isn't a UPI payment QR, or one that asks for a fixed amount, is turned down. Gymzaro never makes a QR from a typed UPI ID: until the owner uploads theirs, members see no QR.
  - Members get the very same QR: their app comes as a link, which can't carry a photo, so Gymzaro keeps the text inside the QR and draws it again from that. In the member's app it says "Scan to pay (gym name)", with the amount to enter and the UPI ID under it. The owner can also show it at the desk while recording a UPI payment.
- **Your Gymzaro plan** (once the plan is switched on, see "Get paid by gyms"): free or paid until when, Pay, Check for updates, and **Your bills**: Gymzaro's bill (PDF) for each payment it confirmed.
- **Plans and prices**: add, edit, delete, or switch a plan off. Members already on a plan keep their dates. A new price applies from their next renewal. A plan runs till the day before the same date: 1 month from 5 Dec is till 4 Jan. If that month is too short, it runs to its last day: 1 month from 31 Jan is till 28 Feb (29 Feb in a leap year).
- **Extras you sell**: personal training, diet plans, supplements and more, with a price per month, per session or one time. Members see the ones switched on in the Extras tab of their app.
- **Classes**: the class timetable (name, days, time, length and trainer). It shows on the gym page and in members' apps.
- **Check-in QR**: the gym's own check-in QR and its poster to print. Turn QR check-in on with an email and password (on a new phone, sign in with the same ones). **Check now** looks for new check-ins straight away. **New QR code** makes a new one if the poster was misused: the old one stops working, so print the new poster. **Sign out** stops check-ins coming to this phone.
- **Your gym's page**: open, copy or share the gym's own page, and print a QR poster for the door.
- **Free trials**: one switch, off to start with. Turn it on if the gym gives new people a free trial workout: the gym page, QR poster, enquiries and messages then offer one. When it's off, nothing in Gymzaro mentions a free trial or a free workout, and the gym page asks people to join instead. Setup asks the same question.
- **Reminders and rules**: after how many days without a visit to call someone, how many days before the end of a plan to remind them, and how many pause days a member gets each year.
- **Refer a friend**: how many free days the member who referred gets, and how many the friend who joins gets. Both are 7 days to start with. Set 0 to give none.
- **WhatsApp messages**: change every message (missed visits, renewal, money to collect, welcome, receipt, trial, birthday, invite back, Google review, referral thank-you…) to your own words, with a live preview.
- **Use it like an app** (install it on the device; until it's installed, Today also shows an **Install the Gymzaro app** card when the phone offers it, with Not now to hide it), **PIN lock**, **Backup and restore**, and **Start again**. Before a restore replaces anything, it shows the gym name, the number of members and the date the backup was made; a file that isn't a Gymzaro backup is turned away. When a week has passed since the last backup (and the gym has members), Today shows a **Time for a backup** card with Download backup and Later (Later waits 3 days). Before the first backup, the Getting started list asks for it instead. A restored file's date counts as the last backup.

## Other features

**For the gym**

- **Money to collect**: when a member pays part of a plan or an extra, the rest is remembered. Collect it later from Today, the member's profile or check-in, send a reminder on WhatsApp, or let it go if you gave a discount.
- **Personal training packs**: sell a pack of sessions (8, 12, 16 or 24) with a trainer, mark each session done, see how many are left, and see each trainer's share in Money.
- **Workout plans**: choose a ready-made plan for a member from their profile (beginner, fat loss, muscle gain, stay fit or home workout). It shows in their app.
- **Expenses**: add rent, salaries, trainer pay, electricity and water, equipment, repairs and more. Money shows what's left after them, month by month.
- **Win back old members**: members whose plan ended a while ago, with an invite message ready to send.
- **Google reviews**: regulars who come often are suggested for a review request, with your review link in the message.
- **The gym's own page**: plans, prices, timings (morning and evening shown separately), classes and extras on one page, with "Open now" or "Closed now", Call, WhatsApp, Directions and a form that sends the gym a WhatsApp message: "I'd like to join" with the plan the person likes, or, when the gym offers free trials, a trial request. The trial form only offers times when the gym is open. Share the link anywhere, or print the QR poster, which shows the timings too.
- **Enquiries**: add walk-ins and calls, reply on WhatsApp, then mark them **Joined** (the add-member form opens already filled in) or **Not interested**. Gyms that offer free trials can also book a trial for each enquiry.
- **Pause a plan**: for a member who is travelling or unwell. The end date moves forward by the same number of days. Members can ask for a pause from their app.
- **Member profile**: plan, dates, visits, payments (tap one to send its bill or change it), money to collect, training (goal, workout plan, personal training), notes, birthday and referrals.
- **Goal calculator**: trainers can make a member's goal plan from their profile or an enquiry (**Goal plan**) and send it on WhatsApp.
- **Refer a friend**: when a friend joins, choose **Referred by a member?** in the add-member form. Both get their free days added to their plan straight away.
- **Undo**: check-ins, sessions and "Done" can be undone from the message at the bottom of the screen.
- **Checks that stop mistakes** in every form:
  - Phone boxes take only numbers. A number must be a real 10-digit mobile number that starts with 6, 7, 8 or 9 (+91 or 0 in front is fine, and a number from another country needs + and its country code). Numbers are saved in one tidy format, like 98765 43210.
  - Names can't have numbers in them, and are saved with capital letters (rohan verma → Rohan Verma).
  - If a number already belongs to another member or enquiry, Gymzaro says who, and asks before saving.
  - Dates must make sense: no payment or bill dated in the future, no birthday that makes someone younger than 5 or older than 100, and plan dates in a sensible range.
  - Prices and amounts must be sensible, and two plans or extras can't have the same name.
  - Classes and free trials must be inside the gym's opening hours.
  - Each message says exactly what to fix, and the cursor goes to that box.

**For members (the member app)**

- **Home**: **Scan to check in** (with a green "Checked in today" once done), the member pass for the desk, plan dates, money left to pay (with a Pay button), today's workout, classes today, their goal, the gym's timings (morning and evening shown separately) with "Open now · closes 11:00 am" or "Closed now · opens at 4:00 pm", and Call or WhatsApp the gym.
- **Train**: today's workout from their plan, with each exercise to tick off and a **Workout done** button. A week view, a streak of weeks with 2 or more workouts, 8 badges to earn, personal training sessions left (with a button to book the next one), the class timetable and every day of their plan. Members can pick their own plan, or follow the one their trainer chose.
- **My goal**: the goal calculator, weight log and progress, and **What to eat**: a sample day of Indian food (veg, egg or non-veg) sized to their calories and protein. Also **body measurements** (waist, chest, arms, hips and thighs, in cm or inches) and **progress photos** side by side.
- **Share my progress**: makes a picture with their progress, workouts, streak and badges to post on WhatsApp status or Instagram. Only their first name is on it.
- **My plan**: renew with any plan (longer plans show the saving), pay by UPI, and ask for a pause.
- **Extras**: the gym's extras, to pay for or ask about.
- **Refer a friend** for free days, and a Google review request for regulars (only if the gym added its review link).

The goal calculator uses the Mifflin-St Jeor formula for calories, and the BMI ranges for Asian adults. It won't set a weight-loss target below a healthy weight, and it never plans fewer calories than a safe minimum (1,500 kcal a day for men, 1,200 for women). To lose weight, the goal then takes longer; if that leaves almost nothing below what they burn, it suggests moving more instead of giving a date. To build muscle, a plan below the minimum is raised to it.

**Installable, and works without internet**

On a web address (not a file opened from a computer), Gymzaro can be added to the home screen and opens like an app: members get an **Add to home screen** card on their Home, and gym owners an **Install the Gymzaro app** card on Today (and the button in Settings → Use it like an app). On an iPhone, the cards say how to do it from Safari's Share button. Once opened, it opens again with no internet: check-ins and payments are saved on the device. Sending WhatsApp messages and paying by UPI still need internet.

**Example gym**: "See an example gym" on the website opens a gym full of sample members, and there are example member apps and an example gym page, so anyone can try every screen. It never replaces a real gym's data.

## How each person gets to it once it's live

Gymzaro is online at `https://gymzaro.netlify.app` (see "Put it online").

| Person | What they open | What they need |
| --- | --- | --- |
| **Anyone** | `https://gymzaro.netlify.app` | Nothing. It's the website. |
| **Gym owner** | `https://gymzaro.netlify.app/#owner` on the gym's phone or laptop | Set up once. Then install it from the card on Today, or Settings → Use it like an app. Use the PIN if staff can see the device. |
| **Member** | Their personal link, sent by the gym on WhatsApp | Nothing to install or sign up for. |
| **New customers** | The gym's page link, from Settings → Your gym's page | Nothing. |

## Important: what works today, and what needs a server

**Works today, for real:**
- Setup, members, check-ins, renewals, money to collect, expenses, personal training, workouts, classes, extras, enquiries, trials, pauses, money, settings, messages, PIN, backup and restore.
- The gym page, the member app, the goal calculator, the diet, measurements, photos, badges and refer-a-friend rewards.
- UPI payment links that open real UPI apps and pay the gym's real UPI ID, and the gym's own uploaded UPI QR.
- WhatsApp buttons that open the chat with the message written. The owner presses Send.
- Member links, installing the app and opening it without internet.
- The gym's check-in QR and poster, and checking in at the desk with the member's pass.
- Members checking themselves in with the gym's QR, once Gymzaro online is set up (below). It was tested end to end with a stand-in for Firebase and a test camera; try it with your own Firebase project before the gym uses it.
- **Owner login**: the gym's data saved online with the owner's email and password, and shared by the owner's phone, the desk phone and a laptop (see "Owner login" below). It was tested with a stand-in for Firebase; it needs the rules from 25 December 2026 published (below).

**Limits of this version (no server yet):**
- **Without an owner login, data lives in one browser on one device.** The gym's data is saved in the browser of the phone or laptop that set it up. Another device won't see it. Download a backup every week (Settings → Backup; Today reminds the owner when a week has passed) and send it to email or Google Drive; restore it to move to a new device. With an owner login, a copy is kept online and every device signed in with it shares the gym.
- **On an iPhone, the app on the Home Screen keeps its own data, separate from Safari.** So the gym app tells iPhone owners to add Gymzaro to the Home Screen before setting up, or to move their gym there with a backup. (Safari can also clear a website's data that isn't opened for a while; the Home Screen app is safer.) The member app doesn't offer the Home Screen on an iPhone, because the app there would open without the member's pass: iPhone members open their app from the gym's WhatsApp link.
- **A browser keeps about 5 million characters for a website.** A gym with 300 members uses roughly 1 million a year (mostly check-ins and payments), so a big gym reaches the limit after about 4 years. The gym app shows a warning at the top when its data gets near the limit, and a red one if a change couldn't be saved, both with a Download backup button. Before that happens, old visits need to be cleared out, or the data moved to an online database.
- **A member's link and the gym page are snapshots.** They show the plan dates, prices and classes from when they were sent. After a renewal or a change, send the link again (the profile has a "Send app link" button).
- **Payments are confirmed by people.** When a member pays by UPI, they tap "I've paid, tell the gym". The owner checks the money arrived and records it.
- **Messages are sent by hand.** WhatsApp opens with the message ready; nothing is sent automatically.
- **What members log stays on their phone.** Their own goal, weigh-ins, workouts, measurements and progress photos are not sent to the gym. A goal plan or workout plan the gym makes is sent in the member's link.
- **QR check-in needs Gymzaro online.** Until it is set up, the QR shows in Settings, but members' apps show the pass for the desk instead of Scan to check in.
- **Members with an older app link** don't get the Scan to check in button. Send them their app link again (open the member, then Send app link).
- **Gyms pay Gymzaro by UPI, and you confirm it by hand.** There is no AutoPay yet: a gym pays when the app reminds it, and you check the money arrived (see "Get paid by gyms").

These need an online database and server, so they are not built yet:
- **Members' apps updating by themselves.** A member's app shows what was in their link; after a renewal, the gym sends the link again.
- **Automatic WhatsApp reminders** (the WhatsApp Business API).
- **Payments that confirm themselves**, and UPI AutoPay for the Gymzaro plan (for example Razorpay).
- **Busy hours**: when the gym is most crowded, shown to members.

## Turn on Gymzaro online (for QR check-in)

Gymzaro online is a free Firebase project that carries members' QR check-ins to their gym's phone.

**It's already set up for Gymzaro** (9 December 2026): the Firebase project is `gymzaro`, its rules are published, and `js/config.js` holds its two values. QR check-in works as soon as the website is online. The steps below are only for setting it up again from the start. They take about 5 minutes, once, for all gyms:

1. Go to **console.firebase.google.com** and sign in with a Google account. Press **Create a project**, name it `gymzaro`, and turn Google Analytics off.
2. In the menu on the left, open **Firestore Database** and press **Create database**. If it asks, choose the **Standard** edition and keep the database ID as `(default)`. Choose the location **asia-south1 (Mumbai)** and **production mode**.
3. In the menu, open **Authentication** → **Get started** → **Email/Password**. Turn it on and press Save.
4. **Firestore Database → Rules**: delete what's there, paste the whole of `firestore.rules` from this folder, and press **Publish**.

   If the Rules box keeps loading, publish the rules from Google Cloud Shell instead. Open **shell.cloud.google.com** with the same Google account, paste this line with your project ID at the end, and press Enter. Press **Authorize** if it asks. It ends with **Done** once the rules are live:

   ```
   curl -fsSL https://raw.githubusercontent.com/Umeshdeora07/gym-app/HEAD/tools/publish-rules.py | python3 - your-project-id
   ```

   Run the same line again whenever `firestore.rules` changes. It last changed on 27 December 2026, for the gym's page (the `pages/` part): until it's published, a new person who scans the check-in QR sees words telling them to ask at the desk instead of the gym's plans, and check-ins work as before.
5. **Project settings** (the gear icon) → **Your apps** → the web icon `</>` → give it any name → **Register app**. It shows `firebaseConfig`. Copy `apiKey` and `projectId` into `js/config.js`:

   ```js
   firebase: Object.assign({ apiKey: 'AIza…', projectId: 'gymzaro-12345' }, own.firebase || {}),
   ```

   These two values are safe to put in the website: they only say which project to use. Never put a service account key or a password there.
6. Put the website online (below). In the gym app, open **Settings → Check-in QR → Turn on QR check-in**, make the gym's account, and print the poster.

**How each gym's data stays separate.** All gyms share one Firebase project, but each gym's check-ins are kept under its own QR ID. The rules in `firestore.rules` let only the account that turned on that gym's QR read its check-ins. A check-in is accepted only with the gym's current QR key and the member's own secret code from their app link, so a photo of the poster alone can't check anyone in, and a deleted member can't check in. Members don't need an account. The gym's phone deletes each check-in from Firebase once it has it. Without an owner login, the gym's other data (members, payments, money) stays on the gym's own device; with one, it's kept under the owner's account (see "Owner login").

**Cost.** Firebase's free plan (Spark) has no time limit and needs no card. Every day it gives 50,000 reads, 20,000 writes and 20,000 deletes, and it starts again at midnight US Pacific time (about 1 pm in India). A gym phone or computer with Gymzaro open on screen looks for check-ins once a minute, which uses about 2 reads (one for the look, one for the rules that check it is the gym's own account); each check-in uses about 4 reads, 1 write and 1 delete. A new person's scan uses 1 read, and each gym's page 1 write a week, or when its prices change. So the free plan is enough for roughly 20 gyms that keep Gymzaro on screen 16 hours a day, and more where owners only open it now and then. If a day's free reads run out, QR check-ins stop until the free amounts start again; members can still show their pass at the desk. To keep that from happening, switch to the pay-as-you-go plan (Blaze) before you reach that many gyms: the same free amounts stay, and only the extra is billed each month, about US$0.03 per 100,000 reads. For 100 gyms that comes to roughly ₹200 a month.

## Owner login (the gym's data online)

With an owner login, a gym's data (members, visits, payments, enquiries, expenses, plans, classes, messages and settings) is also kept in Gymzaro online, under the owner's account. If a phone is lost or reset, the owner signs in on a new one and everything comes back. The owner's phone, the desk phone and a laptop can all sign in with the same login and share one gym.

- **Making it.** A new gym makes it in the last setup step (email and password), or skips it. An existing gym makes it in **Settings → Owner login** (Today also suggests it). A gym with QR check-in on uses its QR check-in account, so there's one login for both. Nothing is sent online until the owner makes or turns on a login.
- **Another device.** On the first setup screen, tap **Already use Gymzaro? Sign in**. If that device already has a gym and the login has one online too, the owner chooses which to keep; a backup of the device's gym is downloaded first.
- **How it stays in step.** Each change is saved on the device first, then sent online a few seconds later. Every device looks for changes from the others every minute while another device is busy, every 4 minutes otherwise, and whenever Gymzaro is opened. Without internet, changes wait and go online when it's back. If two devices change the same member at the same time, the later change wins; check-ins from both are kept; a change wins over a deletion. If two devices add a member at the same moment, both are kept, and one gets the next member number; the owner is told to send that member their app link again.
- **Each device keeps its own** PIN, backup dates and Gymzaro plan reminders.
- **Forgot the PIN?** With a login, the owner signs in with it and the PIN is turned off.
- **Signing out** of a device removes the gym from it (it stays online). **Delete online copy** deletes it from Gymzaro online after the password; every device keeps its own data.
- **Restoring a backup** on a device with a login replaces the online copy too.

**Its rules.** The owner login needs the `owners/` part of `firestore.rules` (added 25 December 2026). Publish the rules again after this update, with the Cloud Shell line in "Turn on Gymzaro online" step 4. Until then, saving online is refused, and the app says so; everything keeps working on the device.

**How it's kept.** `owners/{account}` lists the gym's parts; each part (`owners/{account}/parts/…`) holds up to 50 members, a month of check-ins for 100 members, up to 500 payments of a month, 200 enquiries or a year of expenses. A change sends only the parts it touched, so a check-in sends one small part. Only the account itself can read or change them; nobody can list them. A device only saves when it has seen the latest online copy, so two devices never overwrite each other. The code is in `js/sync.js`.

**Cost.** A device with Gymzaro open looks for changes about 15 to 60 times an hour (1 read each), and each change costs about 2 writes. With QR check-in as well, the free plan is enough for roughly 20 to 40 busy gyms; switch to the pay-as-you-go plan (Blaze) before that, as in "Turn on Gymzaro online".

## Get paid by gyms (the Gymzaro plan)

Each gym gets **7 days free**, then pays **₹999 a month** to you by UPI, or less when it pays ahead: **₹5,499 for 6 months** (saves ₹495) or **₹9,999 for 12 months** (saves ₹1,989). 3 months is ₹2,997. It's off until you put your UPI ID in `js/config.js`, so nothing changes for gyms before then.

**How it works for a gym**

1. A new gym gets 7 days free from the day it's set up. A gym that was already using Gymzaro gets its 7 days from the first time it opens Gymzaro after the plan is switched on. A line at the top of the gym app shows the days left.
2. From **2 days before** the plan ends, that line turns into a reminder with a **Renew** button, and a reminder pops up once a day. Only the gym owner sees this. Members never see anything about the gym's Gymzaro plan, and their apps keep working.
3. The gym taps **Pay**, chooses 1, 3, 6 or 12 months (each shows its price and any saving), and pays with any UPI app (or scans the QR from another phone). The money goes straight to your UPI ID. Then it taps **I've paid**, with the UPI reference number if it has it.
4. You see the payment on the admin page. Check it reached your UPI or bank account, then press **Confirm**. The gym's app picks it up within 6 hours, or straight away when it presses **Check now** (or **Check for updates** in Settings), and its plan runs on for the months paid. Confirming also makes Gymzaro's bill for that payment, numbered GZ-0001, GZ-0002… across all gyms: the gym sees **Download bill** in Payment received and keeps every bill in Settings → Your Gymzaro plan. You can download a gym's bills from its popup on the admin page too.
5. If the plan ends without a payment, Gymzaro **closes for that gym** until it pays: it sees a Renew screen with Pay, I've paid, Download a backup and WhatsApp. Its data stays safe on its phone. While a payment waits for you to check it, the gym stays open for up to 3 days. If you press **Not received**, the gym is told and that wait ends.

The example gym is never charged. The plan needs Gymzaro online (above).

**Switch it on (once)**

1. In `js/config.js`, put your UPI ID and your WhatsApp number (with 91 in front) in `billing`:

   ```js
   billing: Object.assign({ upi: 'yourname@okhdfcbank', name: 'Gymzaro', whatsapp: '919876543210', price: 999, deals: { 6: 5499, 12: 9999 }, trialDays: 7, remindDays: 2 }, own.billing || {}),
   ```

   Anyone can see these two, so use a UPI ID and WhatsApp number meant for the business. `price`, `trialDays` and `remindDays` change the price a month, the free days and when reminders start. `deals` sets the price for paying several months at once: `{ 6: 5499, 12: 9999 }` means ₹5,499 for 6 months and ₹9,999 for 12. Remove a month to drop its deal, or write `deals: {}` for none. A deal that isn't lower than paying month by month is left out, so if you change `price`, change `deals` too. The website and the admin page follow all of them.
2. Publish the new `firestore.rules` with the Cloud Shell line from step 4 above. They add `billing` (each gym's plan) and `pays` (payments waiting to be checked). Until they are published, the plan stays off by itself, so no gym is closed for a plan it had no way to pay; it comes on within 6 hours once they are, with at least 5 free days left.
3. Put the website online (below), so gyms get the new version.
4. Make yourself the admin: open `https://gymzaro.netlify.app/admin.html`, make an account with your email and a password, and it shows a line with your admin ID in it. Paste that line into Cloud Shell and press Enter (it's the same rules line, with your admin ID at the end). When it says **Done**, press **Check again** on the admin page.

**The admin page** (`admin.html`) shows how many gyms are paying (and up to how much a month), on free trial, ending in 2 days or closed. **Payments to check** lists each "I've paid", with the amount, months, UPI reference and when it was sent (an amount that doesn't match the months, deals included, shows what was expected): press **Confirm** or **Not received**. **Gyms** lists every gym, with search and filters. Tap one to add 1 month or 7 days, set the paid-until date, send a WhatsApp reminder, copy its plan code or remove it.

**What's kept online for each gym**: its name, area and WhatsApp number, how many members it has, when its plan began and until when it has paid, under a long random plan code only its devices know. The plan itself never holds members' details. Each gym's app asks for news about every 6 hours, so the plan adds only a few reads a day to Firebase.

**Who gets the money.** Every payment goes straight from the gym's UPI app to your UPI ID, the same as any UPI payment. Nothing passes through Gymzaro's code, Netlify or Firebase, and there are no fees.

**AutoPay (later).** For ₹999 to be taken each month on its own, with the gym able to cancel from its UPI app, you need a payment company such as Razorpay or Cashfree: your own account (with PAN, Aadhaar and a bank account for KYC), about 2–3% in fees, money in your bank 2 working days after each payment, and a small server for its payment updates.

## Your support email

The website shows Gymzaro's support email, **gymzaro@gmail.com**, so gym owners can write to you: in the footer under **Help**, and as the last question, **How do I get help?** Tapping it opens their email app with the subject "Gymzaro help". It's on the website only; the gym app and members' apps don't show it.

To change it, edit `support` in `js/config.js`. Anyone can see it, so use an email meant for the business. Write `email: ''` to hide it. Then change `VERSION` in `sw.js` so the website publishes. The privacy policy and terms (below) show the same email: change the email written in `privacy.html` and `terms.html` too, for anyone who opens them without JavaScript.

## Privacy policy and terms

`privacy.html` (Privacy policy) and `terms.html` (Terms of use) say in plain English what Gymzaro keeps and where, and what gyms agree to: the free days and price, paying by UPI, closing when a plan ends unpaid, refunds, their members' data, and the limits of Gymzaro's responsibility. They're linked from the website's footer, the first setup screen ("By setting up, you agree to…"), the bottom of Settings and the member app (under "Gym app by Gymzaro").

- They're a simple starting point, not legal advice. Have a lawyer read them as Gymzaro grows.
- The support email and the Gymzaro plan's free days, price, deals and reminder days come from `js/config.js` (filled in by `js/legal.js`), so they always match the app.
- When you change their words, change **Last updated** at the top of the page, and `VERSION` in `sw.js` so the website publishes.
- They name Netlify as the host and Google Firebase as Gymzaro online. If you move the website to another host, change that line in `privacy.html`.

## Later

- **Live updates in members' apps**, so a renewal shows without sending the link again.
- A domain of your own, like `gymzaro.in` or `gymzaro.com` (about ₹500–2,000 a year), added to the site on Netlify (see "Put it online").
- **Razorpay** for automatic payment confirmation, UPI AutoPay renewals, and UPI AutoPay for the Gymzaro plan.
- **WhatsApp Business API** for automatic reminders.
- **GST invoices** and multi-branch support.

## Open it on your computer

Double-click `index.html`. It opens in your browser. Nothing needs to be installed. (Installing it as an app and opening it without internet need a web address, so use a web server for those.)

Or serve the folder with any static web server, for example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Put it online

**It's online at `https://gymzaro.netlify.app`**, on Netlify's free plan, set up on 9 December 2026. Netlify's free plan allows business sites. To set it up again, it takes about 10 minutes:

1. Go to **app.netlify.com** and press **Sign up with GitHub**, with the GitHub account that has this repository.
2. Press **Add new project** → **Import an existing project** → **GitHub**. If GitHub asks which repositories Netlify may see, choose **Only select repositories** → `gym-app` and press **Install**. Then pick `Umeshdeora07/gym-app`.
3. Check what Netlify shows: the branch is `claude/great-maxwell-xrfb7u` (this repository's main branch), the build command is empty, and the publish directory is the main folder (`netlify.toml` sets it). Press **Deploy**.
4. When it says **Published**, open **Project configuration** → **Change project name**, type `gymzaro` and save. The address is now `https://gymzaro.netlify.app`. If that name is taken, try another, like `gymzaro-app`.
5. Open the address on the gym's phone, set up the gym, and add it to the home screen.

**The "Powered by Netlify" badge.** Since 19 August 2026, new projects on Netlify's free plan show a "Powered by Netlify" badge at the bottom right of every page, above everything else. Gymzaro makes room for it: while the badge is there, the phone menus, the buttons at the bottom of each window and the messages move up, so the badge never covers them. With no badge they go back down by themselves. To turn the badge off, go to **Project configuration** → **General** → **Powered by Netlify badge**. New visitors see the change at once. Phones that already opened Gymzaro use their own copy of the app, so they lose the badge with the next new version (see "How a new version is published"). If the free plan doesn't let you turn it off, you can keep it, or move to a paid Netlify plan or to Cloudflare Pages (below), which is free and adds no badge. Don't hide the badge with code: on the free plan, Netlify makes it part of the plan.

**How a new version is published.** Each publish uses 15 of the free plan's 300 credits a month, so Netlify publishes the website only when `sw.js` changes (`netlify.toml` says so). To publish a new version, change `VERSION` at the top of `sw.js` (for example `gymzaro-v2` to `gymzaro-v3`) in the same push as the other changes. A push that doesn't change `sw.js` shows as **Canceled** in Netlify's list of deploys: that's normal. Each phone then fetches the new version in the background the next time Gymzaro opens. When it has arrived, an open Gymzaro reopens by itself with it, a few seconds after opening; if someone is typing or a window is open, it shows **A new version of Gymzaro is ready** with a **Reload** button instead, and the next open uses it anyway. (Phones that still have a version from before 10 December 2026 get this from their next update on; until then, closing Gymzaro fully and opening it again shows the new version. Never clear the browser's data for Gymzaro to update it: that deletes the gym's data on that phone.)

**What it costs.** Nothing, within the free plan's 300 credits a month. Phones keep Gymzaro's files, so opening it again is one small request. A phone's first visit, and each new version, fetches about 25 files (about 300 KB). Netlify counts 2 credits for every 10,000 requests and 20 credits for every GB sent, so about 1,000 phones using Gymzaro every day, with 4 new versions a month, use roughly 120 credits. Netlify's **Usage** page shows the credits used. If a month's credits run out, Netlify stops showing the website until the next month, so move to a paid Netlify plan before that.

**A domain of your own: best before gyms start using Gymzaro** (like `gymzaro.in` or `gymzaro.com`, about ₹500–2,000 a year). With your own domain, you can later move the website to any host (Cloudflare Pages, a paid plan) without anything changing for gyms and members. Buy it from any domain seller, then in Netlify open **Domain management** → **Add a domain** and follow the steps. Netlify adds HTTPS for free. Then change `https://gymzaro.netlify.app/` to the new address in the link-preview lines near the top of `index.html` (`og:url` and `og:image`). Netlify doesn't send visitors from `gymzaro.netlify.app` to the new domain by itself, and that's on purpose here: each phone keeps Gymzaro's data under the address where it was used, and members' links and QR posters carry the old address. So first each gym moves its data (Settings → Backup on the old address, then restore on the new one), and only then is the old address set to forward to the new one.

**Cloudflare Pages: free, with no badge.** Its free plan allows business sites, doesn't charge for visits to the site's files, and publishes up to 500 times a month. It takes about 10 minutes:

1. Go to **dash.cloudflare.com**, sign up, and confirm your email.
2. Open **Workers & Pages** → **Create application** → **Pages** → **Connect to Git** → **GitHub**. Let Cloudflare see `gym-app` (**Only select repositories**), then pick `Umeshdeora07/gym-app` and press **Begin setup**.
3. Type the project name `gymzaro`. Production branch: `claude/great-maxwell-xrfb7u`. Framework preset: **None**. Leave the build command empty. Build output directory: leave it empty, or type `/` if it asks for one. Press **Save and Deploy**.
4. The address is `https://gymzaro.pages.dev`, or a similar one Cloudflare shows if that name is taken.

Cloudflare publishes every push, but phones still get a new version only when `VERSION` in `sw.js` changes. It reads `_headers` for the same safety headers as on Netlify. If gyms have already set up on another address, move their data first (see the domain note above).

Any other static host works too. **GitHub Pages** and **Vercel's free (Hobby) plan** don't allow paid services, so use them only for testing. (For GitHub Pages: the repository's Settings → Pages, choose the branch and the root folder; `.nojekyll` is already included.)

## Files

```
index.html              page shell and top bar
manifest.webmanifest    app name and icons, for "Add to Home screen"
sw.js                   keeps the app's files on the phone, so it opens fast and without internet (change VERSION in it to publish a new version)
netlify.toml            Netlify settings: publish only when sw.js, netlify.toml or _headers changes
_headers                safety headers (only the camera is allowed, for the QR scanner, and other websites can't show Gymzaro in a frame), read by Netlify and Cloudflare Pages
icons/                  app icons, and og-image.jpg: the picture WhatsApp and others show when the website's link is shared
favicon.ico             the small icon browsers and Google show for the website
css/style.css           all styles and animations
js/store.js             the gym's data and every action (members, check-in, payments, money to collect, training, expenses, classes, settings, backup, links)
js/ui.js                shared parts: icons, messages, pop-ups, QR codes, WhatsApp message box, charts, installing the app
js/goal.js              the goal calculator, used by the member app and the gym app
js/train.js             workout plans, badges and the sample Indian diet
js/home.js              the website
js/owner.js             the gym app (Today, Members, Enquiries, Money, Settings)
js/member.js            the member app
js/page.js              the gym's own page
js/main.js              opens the right part for the address (#home, #owner, #member, #pass=…, #in=…, #ci=…, #gym=…, #start)
js/config.js            the two Firebase values for Gymzaro online (filled in for the gymzaro project), and Gymzaro's own price, free days, UPI ID and WhatsApp (billing)
js/cloud.js             talks to Gymzaro online: the gym's account, members' codes, check-ins and Gymzaro plans
js/sync.js              owner login: keeps the gym's data online and in step on every device signed in
js/plan.js              the gym's Gymzaro plan: free days, reminders, Pay, I've paid, bills, and closing when it ends unpaid
js/bill.js              bills as PDF files: a gym's receipt for a member, and Gymzaro's receipt for a gym (drawn, then shared or downloaded)
admin.html, js/admin.js the admin page for Gymzaro's owner: payments to check and every gym's plan
privacy.html, terms.html the privacy policy and terms of use (see "Privacy policy and terms")
js/legal.js             fills in the support email and the plan's prices on those two pages, from js/config.js
js/scan.js              the QR scanner: camera or photo
js/vendor/qrcode.js     QR code library (MIT license)
js/vendor/jsQR.js       QR reader for phones without their own (Apache 2.0 license, see jsQR-LICENSE.txt)
firestore.rules         who may read or write what in Gymzaro online (paste into Firebase)
tools/publish-rules.py  publishes firestore.rules from Google Cloud Shell (and adds your admin ID), for when the Rules box in Firebase won't load
```

Default plans, extras and rules for a new gym are at the top of `js/store.js` (`DEFAULT_PLANS`, `DEFAULT_ADDONS`, `DEFAULT_RULES`). Each gym changes its own in Settings. Workout plans and the foods in the sample diet are at the top of `js/train.js`.

## Credits

- QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT license. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- QR reading: [jsQR](https://github.com/cozmo/jsQR) by Cosmo Wolfe and contributors, Apache License 2.0. Phones with their own QR reader use that instead.
- Fonts: Archivo and Inter from Google Fonts. Offline, the page uses the device's own fonts until they have been saved once.
- Icons are drawn in `js/ui.js`.
