# Decisions

## 2026-12-24 – Panel history: files from the USB stick, not a connection
- What: an owner-only window "נתוני הפאנל (USB)" takes the files that the panel's SAVE DATA buttons write (S2 §3.6) and keeps them unchanged in `panel_files`.
- Why files: the rule that the app never connects to equipment stays; a link to the controllers (LAMTEC, RWF55) could also change settings.
- Why owner only: all customers still share one site, so a customer would see another plant's boiler. Open it to customers only after plants are separated.
- Not guessed: the book does not describe the inside of the files. The app shows them as written; a date range appears only when every line has a date and the file proves the day/month order. No graphs or conclusions until a real file arrives.
- Checked: unit tests on made-up files, SQL permission test, browser test at 390px, a 19 MB file read and packed in about 9 s on the PC. Not checked: a real panel file, a USB stick on a phone.

## 2026-12-24 – Customer entry by personal link
- What: the owner adds a customer by name + e-mail and sends a personal link; no time limit.
- Why: simplest for the customer, no mail service to pay for, reuses the trial-link mechanism and every existing lock. The sign-in address is a hash of the e-mail, so the server never mails the customer and an owner or invite address cannot collide.
- Super password (Meni, 24.12.2026): not asked from customers added by e-mail; still asked from user-name customers. Accepted cost: whoever opens a forwarded link first gets in until blocked.
- Password inside the link: kept (the part after # is not sent to the web server). An outside review suggested sending it only as message text; that would undo the one-tap entry Meni approved.
- Checked: SQL tests for add, duplicate, block, remove, add again, non-owner and anonymous; browser test for a good and a dead link.
