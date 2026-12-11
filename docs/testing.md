# StockPick – Testing

Two kinds of testing were carried out on **11 December 2026** on the development machine
(Windows 11, Node.js v24.12.0):

1. **Automated API tests** – 35 tests in `backend/test/`, run with `npm test` in `backend/`.
   Each test file starts the real Express API with a fresh in-memory SQLite database.
2. **Browser walkthrough** – a scripted Chrome session (Puppeteer, run outside the repository)
   that used the real user interface against a server loaded with the demo seed data.
   Screenshots are in [screenshots/](screenshots/).

All results below are actual results from these runs. **Final run: 35 / 35 automated tests passed,
19 / 19 browser checks passed.**

## How to re-run

```bash
cd backend
npm test
```

## 1. Automated API tests

| ID | Story | Test steps | Expected result | Actual result | Pass/Fail |
|---|---|---|---|---|---|
| TC-MAT-01 | STK-6 | Create material with all fields | 201, all fields saved | As expected | Pass |
| TC-MAT-02 | STK-6 | Create material with initial quantity 100 | One `IN` movement of 100 recorded | As expected | Pass |
| TC-MAT-03 | STK-6 | Create material with existing ID in different case (`mat-001`) | 409 "already exists" | As expected | Pass |
| TC-MAT-04 | STK-6 | Create with blank name, negative quantity, negative minimum, decimal quantity | 400 for each | As expected | Pass |
| TC-MAT-05 | STK-7 | Edit name/location and send quantity 9999 | Details updated, quantity unchanged (100) | As expected | Pass |
| TC-MAT-06 | STK-7 | Edit a material's ID to another material's ID | 409 | As expected | Pass |
| TC-MAT-07 | STK-8 | Search "screw", "MAT-001", non-matching text | Correct single match; empty list | As expected | Pass |
| TC-MAT-08 | STK-8 | Get material 9999 and "abc" | 404 | As expected | Pass |
| TC-STK-01 | STK-9 | IN 30 on material with 50 | Balance 80 | As expected | Pass |
| TC-STK-02 | STK-10 | OUT 25 | Balance 55 | As expected | Pass |
| TC-STK-03 | STK-9/10 | Quantities 0, -5, "abc", 2.5, null | 400 each; balance unchanged | As expected | Pass |
| TC-STK-04 | STK-10 | OUT 56 when 55 available | 409 "Insufficient stock"; balance and history unchanged | As expected | Pass |
| TC-STK-05 | STK-10 | OUT exactly the available quantity (7) | Balance 0 | As expected | Pass |
| TC-STK-06 | STK-9/10 | Invalid type, unknown material, missing material | 400 / 404 / 400 | As expected | Pass |
| TC-STK-07 | STK-11 | List history; filter by type IN + material | Newest first with material, type, quantity, date; filter correct | As expected | Pass |
| TC-JOB-01 | STK-12/13 | Create job with 2 materials | 201, status Planned, 2 lines with location | As expected | Pass |
| TC-JOB-02 | STK-12 | Create job with existing Job ID (different case) | 409 | As expected | Pass |
| TC-JOB-03 | STK-13 | Create jobs with quantity 0, -3, unknown material | 400/400/404; no job created (rolled back) | As expected | Pass |
| TC-JOB-04 | STK-13 | Add material to job; add same material again | 201; then 409 | As expected | Pass |
| TC-JOB-05 | STK-13 | Remove unpicked line | Line removed | As expected | Pass |
| TC-JOB-06 | STK-14 | Change status to In Progress; to "Shipped" | 200; 400 | As expected | Pass |
| TC-JOB-07 | STK-14 | Complete job before picking | 409 | As expected | Pass |
| TC-JOB-08 | STK-14 | List jobs, filter by Planned, get unknown job | Correct lists; 404 | As expected | Pass |
| TC-PCK-01 | STK-15/16 | Open picking list | Location, required, available and `enough_stock` flag correct | As expected | Pass |
| TC-PCK-02 | STK-16 | Confirm line needing 5 when 3 available | 409; stock, picking records and movements unchanged | As expected | Pass |
| TC-PCK-03 | STK-17 | Confirm with quantity 9, 11, 0, -1 (required 10) | 400 each; stock unchanged | As expected | Pass |
| TC-PCK-04 | STK-17 | Confirm valid pick of 10 | 201; stock 100→90; one PICKING movement "Job JOB-1"; job In Progress | As expected | Pass |
| TC-PCK-05 | STK-17 | Repeat same request (same key) | 200 `already_confirmed`; stock stays 90 | As expected | Pass |
| TC-PCK-06 | STK-17 | Confirm same line with a new key | 409 "already been picked"; stock stays 90 | As expected | Pass |
| TC-PCK-07 | STK-17 | Send 3 confirmations for one line at the same time (2 same key, 1 other key) | Exactly one 201; stock deducted once (13→8) | As expected | Pass |
| TC-PCK-08 | STK-14/17 | Complete fully picked job; try picking on a completed job | 200; 409 and stock unchanged | As expected | Pass |
| TC-PCK-09 | STK-17 | Confirm without key; unknown line | 400; 404 | As expected | Pass |
| TC-DSH-01 | STK-18/19 | Open dashboard | Total 2, 1 low-stock material, job counts correct | As expected | Pass |
| TC-DSH-02 | STK-18/19 | OUT timber to its minimum, IN paint above minimum, reload | Low-stock list switches to timber; recent movement shown first | As expected | Pass |
| TC-RPT-01 | STK-20 | Filter movements by today, by future date, by invalid date | 4 rows; 0 rows; 400 | As expected | Pass |

## 2. Browser walkthrough (user interface)

Run against the demo seed data in headless Chrome at 1360×900 and 400×850.

| ID | Story | Steps | Expected result | Actual result | Pass/Fail |
|---|---|---|---|---|---|
| UI-01 | STK-18 | Open Dashboard | Cards show 10 materials, 3 low-stock alerts | As expected ([01](screenshots/01-dashboard.png)) | Pass |
| UI-02 | STK-18/19 | Check dashboard sections | Low-stock alerts, job status, recent movements, current stock visible | As expected | Pass |
| UI-03 | STK-6 | Add material TST-001 via form | Success message "Material TST-001 added." | As expected | Pass |
| UI-04 | STK-6 | Add material with ID `tst-001` | Error "Material ID "tst-001" already exists." | As expected ([03](screenshots/03-material-duplicate-error.png)) | Pass |
| UI-05 | STK-8 | Search "hinge" | Table shows only TST-001 | As expected | Pass |
| UI-06 | STK-7 | Open Edit | Quantity field is read-only with hint | As expected ([04](screenshots/04-material-edit.png)) | Pass |
| UI-07 | STK-7 | Change location to E-05 and save | Location saved, quantity still 10 | As expected | Pass |
| UI-08 | STK-9 | Record IN 15 | Success message; balance 25 | As expected | Pass |
| UI-09 | STK-10 | Record OUT 999 | Error "Insufficient stock … available 25 pcs" | As expected | Pass |
| UI-10 | STK-9/10 | Check balance after the two movements | 25 | As expected ([05](screenshots/05-stock-movements.png)) | Pass |
| UI-11 | STK-12/13 | Create JOB-2001 with 2 materials | Success message, job details shown | As expected ([07](screenshots/07-job-order-details.png)) | Pass |
| UI-12 | STK-16 | Open picking for JOB-1003 (oak short) | "Insufficient stock (short 4 pcs)", confirm disabled | As expected ([08](screenshots/08-picking-insufficient.png)) | Pass |
| UI-13 | STK-17 | Enter 5, tick check box, **double-click** Confirm | Stock 25→20 (once), success message | As expected ([09](screenshots/09-picking-confirmed.png)) | Pass |
| UI-14 | STK-17 | Check movement history | Exactly one PICKING movement | As expected | Pass |
| UI-15 | STK-14 | Check job status after first pick | In Progress | As expected | Pass |
| UI-16 | STK-20 | Movement report, filter type PICKING | Only PICKING rows | As expected ([11](screenshots/11-report-movements.png)) | Pass |
| UI-17 | STK-20 | Job order report | JOB-2001 listed | As expected ([12](screenshots/12-report-jobs.png)) | Pass |
| UI-18 | – | Dashboard at 400 px width | No horizontal page scrolling; navigation on top | As expected ([13](screenshots/13-mobile-dashboard.png)) | Pass |
| UI-19 | – | Browser console during whole walkthrough | No JavaScript errors (expected 400/409 responses ignored) | As expected | Pass |

## Defects found and fixed during development

| # | Problem | Fix |
|---|---|---|
| 1 | `npm test` treated the shared helper file as a test file | Test script limited to `test/**/*.test.js` |
| 2 | First browser run reported 2 failures | Both were faults in the test script (it did not clear input fields before typing, and counted expected 409 responses as errors). The script was corrected; the application needed no change. |

## Not tested

- Keyboard-only navigation and screen-reader behaviour were not tested systematically. The forms use visible labels, native controls and focus outlines.
- Browsers other than Chrome were not tested.
- Behaviour with several users at the same time was only tested at API level (TC-PCK-07).
