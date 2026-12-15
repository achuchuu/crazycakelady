# Crazy Cake Lady

A static Web Design and Development project for a cake studio in Iloilo City. Visitors can browse cakes by occasion, customize a design, review an estimate and prepare an inquiry. Contact is a practice form. Freebies is a demonstration. The cart saves choices in this browser. The site takes no payments and submits no orders.

## Team submission

[Live site](https://crazycakelady.vercel.app/) · [Team members and contributions](TEAM-README.md#team) · [Final report](docs/final-documentation.md) · [PDF](docs/final-documentation.pdf) · [Screenshots](docs/screenshots/) · [Evidence](docs/evidence/) · [Individual write-ups and AI credits](docs/credits.md)

The [original team README](TEAM-README.md), reports, source images and tests preserve the earlier submission. They refer to the file layout at [the team checkpoint](https://github.com/achuchuu/crazycakelady/tree/2bbddb139c1c700c569bd1149ae96273ed8869f3). Use the instructions below and [current test results](docs/TESTING.md) for the reorganized site. The original tests in `tests/` target the earlier scripts.

## Run locally

From the folder containing `index.html`, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [Home](http://127.0.0.1:8000/) or [Design a Cake](http://127.0.0.1:8000/builder.html). Use HTTP so the browser can load JavaScript modules and model files. No dependency installation or build is needed.

## Find a file

- The seven pages are `index.html`, `cakes.html` (Gallery), `freebies.html`, `about.html`, `contact.html`, `cart.html` and `builder.html`.
- `css/` has shared colors, layout and components. Page styles are in `css/pages/`.
- `js/shared/` handles navigation, browser storage, form tools and the cart. `js/pages/` contains the page interactions. About uses shared navigation alone.
- `js/builder/main.js` connects the design, controls and preview. Models and pictures are in `assets/` and `images/`.
- [Five-minute demo](docs/CODE-TOUR.md) · [Requirements and business facts](docs/REQUIREMENTS-CHECK.md) · [Credits](docs/THIRD-PARTY.md) · [Test results](docs/TESTING.md)

## Vercel handoff

After project approval, import the chosen Git repository in Vercel. Select **Other**, use the repository root as the project root, leave the install and build commands empty and serve the root directory (`.`). Keep the HTML filenames. Check the live root, refresh each page directly and open a Gallery cake on a phone. Confirm that the model loads and the cart opens. Save desktop and mobile screenshots for grading.

Keep the local development archive outside the uploaded site. It contains earlier tests, working notes and the original credit records. Confirm the dated guide, photos and external destinations with the studio before publication.
