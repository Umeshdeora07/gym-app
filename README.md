# Comeback: gym retention website + live demo

Comeback is a website for gym software that finds members who are slipping away, brings them back in one tap, and turns renewals and add-ons into money.

It has three parts. Switch between them with the buttons at the top right:

| View | What it is |
| --- | --- |
| **Website** | The marketing page: animated hero, how it works, features, a savings calculator, pricing and FAQ. |
| **Owner** | The dashboard a gym owner or front desk uses every day. |
| **Member** | The member app, shown inside a phone frame. It runs in the browser, so there is nothing to install. |

Everything runs in the browser with a sample gym, *Iron Temple Gym*, so you can click through every feature right away.

## How to open it

Double-click `index.html` and it opens in your browser. Nothing needs to be installed.

Or serve the folder with any static server, for example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

In the owner view, **Reset demo data** (bottom of the sidebar) loads a fresh sample gym.

## The four screens from the reel

1. **Red list (no-shows).** Members who haven't trained in 10+ days (filters for 7, 10, 14 and 21 days), worst first. Call or WhatsApp with a message already written, then mark them as contacted.
2. **QR check-in with streaks.** Members show their QR pass at the desk. Each visit grows their day streak and unlocks badges.
3. **Renewals.** Plans ending this week, with one-tap WhatsApp reminders and a button to record the payment. Members can also renew in the app; longer plans show how much they save.
4. **Add-on store.** Personal training, diet plans, HIIT, physio, steam & sauna and protein, bought in two taps.

## Extras added on top

- **Live crowd meter:** how busy the gym is now, plus a typical day by hour.
- **WhatsApp messages already written** for every situation (missed visits, renewal, enquiry, trial, birthday).
- **Streak board and badges:** First rep, Week warrior, Fortnight, Early bird, Night owl, 50 club.
- **Revenue:** daily check-ins for 30 days, plans vs add-ons for 6 months, and add-on sales.
- **Check-in desk:** search a name or ID and press Enter to check someone in. Includes a gate QR to print for the entrance.
- **Members list:** search, filters (active, at risk, ending soon, paused, expired) and an add-member form.
- **Website:** savings calculator, pricing plans and FAQ.

## More gym features

- **Enquiries and free trials.** Walk-ins, calls and Instagram enquiries in one list. Reply with a ready message, book a free trial (day and time), then mark them **Joined** (opens the add-member form already filled in) or **Not interested**. A funnel shows enquiries → trials → joined for the last 30 days.
- **Pause, don't quit.** A member who is travelling or unwell can pause for up to 30 days a year. The end date moves, and they stay off the red list while away. Checking in ends the pause early, and unused days stay in their allowance. Pause from the red list, a member's profile or the member app.
- **Birthday wishes.** Birthdays this week on the overview, with a one-tap WhatsApp wish.
- **Weight progress.** Members log their weight and see a line toward their goal.
- **Bring a friend.** Every member gets a personal code and a WhatsApp invite. Friends they send show up in Enquiries with the member's name.
- **Member profiles.** Tap any name in Members for plan, visits, streak, weight and add-ons, then renew, pause or message from the same screen.

## Animations

- Sections fade in as you scroll, and numbers count up.
- The "how it works" phone sticks while you scroll through the steps.
- Cards have a soft light that follows the cursor and a slight 3D tilt.
- Confetti plays on check-in, payment and new records.
- Charts draw themselves, and the words band scrolls.
- Tabs change smoothly.

All motion is turned down for people who set *Reduce motion* on their device.

## Files

```
index.html            page shell, top bar and view switch
css/style.css         all styles and animations
js/store.js           sample gym data and every action (check in, renew, pause, enquiries…)
js/ui.js              shared parts: icons, toasts, pop-ups, charts, QR codes, WhatsApp message box
js/home.js            the website
js/owner.js           owner dashboard
js/member.js          member app
js/main.js            switches between Website, Owner and Member
js/vendor/qrcode.js   QR code library (MIT license)
```

## Make it yours

| To change | Where |
| --- | --- |
| Gym name and area | `GYM` in `js/store.js` |
| Membership plans and prices | `PLANS` in `js/store.js` |
| Add-ons and prices | `ADDONS` in `js/store.js` |
| Pause allowance (30 days a year) | `PAUSE_DAYS` in `js/store.js` |
| Comeback's own pricing on the website | `tiers` in `js/home.js` |
| WhatsApp behaviour | `CB.config.waDirect` in `js/store.js`. Leave it `false` to open WhatsApp with the message ready so you pick the chat. Set it to `true` to open the member's own chat (needs real phone numbers). |

## Good to know: this is a demo

- Data is kept only in this browser (localStorage) and the sample gym is made fresh each day, so dates stay current. Nothing is sent to a server.
- Payments are simulated. No money moves.
- WhatsApp buttons open WhatsApp with the message ready; nothing is sent automatically.
- The fonts come from Google Fonts. Offline, the page falls back to system fonts.

## What to add next to make it a real product

1. **Backend and database** (Supabase or Firebase). Replace the functions in `js/store.js` with real calls so every phone and desk sees the same data.
2. **Logins** for owner, staff and members (phone number + OTP).
3. **Real payments and auto-renewal** with Razorpay or UPI AutoPay.
4. **Automatic WhatsApp reminders** through the WhatsApp Business API (approved message templates).
5. **Install as an app (PWA)** with offline check-in at the desk.
6. **Camera QR scanning** at the front desk, or a tablet at the gate.
7. **Workout and diet plans** from trainers, shown in the member app.
8. **Trainer, PT and class booking** with time slots and limits.
9. **GST invoices and receipts** as PDF.
10. **Multi-branch** with staff roles and reports per branch.
11. **Export to Excel or Google Sheets.**
12. **Hindi and regional languages.**
13. **Part payments and dues** tracking.
14. **Body measurements and progress photos**, not just weight.

## Credits

- QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT license. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- Fonts: Archivo and Inter from Google Fonts.
- Icons are drawn in `js/ui.js`.
