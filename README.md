# Rota

A private health tracker. It needs no account, no server and no AI, and it keeps working without Claude.

## Put it online for free (about 5 minutes)

Rota needs its own web address so phones can install it and use it offline. The app files contain none of your data, so it's fine for them to be public.

**GitHub Pages**

1. Make a free account at github.com and create a new public repository, for example `rota`.
2. Choose "uploading an existing file" and drag in everything inside this folder. Keep the folders `css`, `data`, `fonts`, `icons`, `js` and `lib` as they are.
3. Commit the files, then open Settings, then Pages. Under "Branch" choose `main` and save.
4. After a minute or two the page shows your address, usually `https://yourname.github.io/rota/`.

Any other host for static files works the same way.

## Install it

Open the address, then More, then Put Rota on your home screen. It shows the steps for the device you're holding. In short:

- **iPhone or iPad:** open the address in Safari, tap Share (behind the three dots on newer iPhones), then Add to Home Screen. Do this before logging much. Safari can clear data from websites that aren't opened for a week, and what's logged in Safari doesn't follow along to the home screen app.
- **Android:** open the browser menu and choose Install app or Add to Home screen.
- **PC:** use the install icon in the address bar in Chrome or Edge.

## Make it easier

- The yellow button is always the main thing to do on a page. The question mark explains the page you're on, and More, Help answers common questions.
- More, Text size and view has larger text and a simple view with only the basics. Nothing is deleted when you switch.

## Browsers

Rota needs a browser from 2024 or later: Chrome or Edge 123, Safari 17.5 (iOS 17.5) or Firefox 120. The main steps have been run in Chrome, Firefox and WebKit, the engine Safari is built on, but not on a real iPhone or Android phone.

## Languages

Rota speaks English and Swedish. A new visitor gets the language of their device, and anyone can change it under More (Mer in Swedish). The Swedish texts are in `js/sv.js`. The longer USDA food list stays in English.

## Food data

- Built-in foods come from the USDA National Nutrient Database for Standard Reference, release 28 (public domain). Everyday names and typical serving sizes were added for this app.
- Carbs are shown without fibre, as on European labels.
- Barcode scanning needs an address that starts with https, which GitHub Pages gives you. It checks your own foods first. If you allow it, it then asks Open Food Facts (openfoodfacts.org, data under the ODbL licence) and sends only the barcode number.
- The 76 built-in recipes are in `data/recipes.js`. Their nutrition is worked out from the ingredients.
- Ingredient amounts are scaled to the calories on each plate and rounded to amounts you can measure, so a plate usually lands within a few percent of its number.
- Everything else works without internet.
- Suggestions leave out what doesn't fit the diet, allergies and dislikes in the profile. They go by what foods usually contain, so always read the label. The long USDA list has no allergy information, and for it Rota can only guess from the name.

## Training

- The 97 exercises are in `data/moves.js`, in both languages. The rules for sets, progress and lighter weeks are in `js/train.js`.
- You move up when every set reaches the top of its range with something left. After five training weeks in a row the sixth is lighter.
- The plans are general training guidance. They don't replace a doctor or physiotherapist, and nobody has checked your technique.

## Progress, recovery and Learn

- The rules for the goal forecast, recovery score, muscle balance and caffeine times are in `js/insight.js`. The recovery score is this app's own estimate, not a medical measurement.
- The hormone texts and tips are in `data/library.js`, in both languages, with a link to the source of each researched claim. They were written from published guidelines and reviews in December 2026. No doctor has reviewed them.

## Your data

- Data is stored on each device, tied to the web address. If you change the address, back up first and restore at the new one.
- To move between phone and PC, use More, then Back up on one and Restore or merge on the other. For each item, the newest version is kept.
- Progress photos are kept separately and aren't in the normal backup. Save them from Progress, Body, Save or restore photos.
- Backup files aren't encrypted, so keep them somewhere private.
- Anyone you give the address to starts with a blank profile and can't see your data.

## Updating

Upload the new files over the old ones. If you edit files yourself, also change `VERSION` at the top of `sw.js`, or devices will keep the old copy.

## Licences

The barcode reader is zxing-wasm, under the MIT licence.

Familjen Grotesk and Figtree are used under the SIL Open Font License 1.1.
