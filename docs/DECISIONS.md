# Decisions

## 2026-12-24 – Customer entry by personal link
- What: the owner adds a customer by name + e-mail and sends a personal link; no time limit.
- Why: simplest for the customer, no mail service to pay for, reuses the trial-link mechanism and every existing lock. The sign-in address is a hash of the e-mail, so the server never mails the customer and an owner or invite address cannot collide.
- Super password (Meni, 24.12.2026): not asked from customers added by e-mail; still asked from user-name customers. Accepted cost: whoever opens a forwarded link first gets in until blocked.
- Password inside the link: kept (the part after # is not sent to the web server). An outside review suggested sending it only as message text; that would undo the one-tap entry Meni approved.
- Checked: SQL tests for add, duplicate, block, remove, add again, non-owner and anonymous; browser test for a good and a dead link.
