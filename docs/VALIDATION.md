# Validation record

Recorded on **30 November 2026** for the initial web, native-client and API release.

## Automated checks executed locally

| Check                                    | Observed result                                              |
| ---------------------------------------- | ------------------------------------------------------------ |
| `npm run format:check`                   | Pass                                                         |
| `npm run lint`                           | Pass across API, packages, mobile and web                    |
| `npm test`                               | **19 tests passed**, zero failed or skipped                  |
| `npm run build`                          | Next 16.4.6 production build passed                          |
| `npm run build:mobile`                   | Expo SDK 58 web export and iOS/Android Hermes exports passed |
| `npx expo install --check` in mobile     | Dependencies up to date                                      |
| `npx expo-doctor` in mobile              | **20/20 checks passed**                                      |
| `npm audit --audit-level=moderate`       | Zero reported vulnerabilities at validation time             |
| `npm run smoke` against running services | API health, listing collection and website response passed   |
| `git diff --check`                       | Pass                                                         |

The dependency audit is a point-in-time result, not a guarantee about future advisories. The scoped Expo fingerprint minimatch override and pinned nodemon version avoid advisories encountered during setup.

## Browser walkthrough executed

Using seeded local data in the in-app browser:

- Searched Bengaluru from the home page and received two matching stays.
- Compared two stays and inspected rent, maintenance, deposits, variable utilities, and known move-in totals.
- Signed in as demo guest, saved a stay, sent an enquiry, and saw its pending state in the inbox.
- Signed in as demo owner, accepted that enquiry, opened the owner editor, and successfully saved the listing.
- Inspected the website at desktop, 390px and 320px widths. Fixed the decorative background overflow; measured document width equals viewport width at both phone sizes.
- Opened the Expo **web export** at phone width, signed in as guest, and saw the stay previously saved from the website and the accepted enquiry from the same API.
- Switched the Expo client to owner, opened the native-style editor and successfully saved a listing.

Preview images are in [images](images/). The Expo screenshot shows the React Native web rendering; it is not presented as an iOS or Android device capture.

## Environment findings

Native file watchers were unavailable in the development sandbox. The API’s nodemon polling reload and the web’s `dev:poll` webpack fallback were launched successfully; the polling web server served HTTP 200. The production build and production preview also ran successfully.

## Checks not performed

- Installation on a real iPhone or Android phone, native SecureStore lifecycle and device screen-reader testing.
- Signed native binary creation or store submission.
- Deployment to a public production service, real-user acceptance testing, operational verification, backup/restore drills, or load testing.
- Docker image execution; the installed Docker CLI had no running daemon.

The GitHub workflow repeats formatting, lint, tests and both build checks. The [first complete remote run](https://github.com/samiksha-jangid27/StayYaar/actions/runs/46310646272) passed the full pipeline on Node 22. The latest commit status is available on the repository’s Actions tab.
