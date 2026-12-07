# Source register

| ID | Document | Edition | Pages | Location | Page rule | Status |
|---|---|---|---|---|---|---|
| S1 | LAMTEC Quick Reference for Endusers, ETAMATIC OEM / S OEM | DLT2015-22-aEN-007, ©2022 | 24 PDF | project files | PDF = printed + 1 | General family source. Does not list H009 |
| S2 | UNICAL boiler operating instructions (PLC + Weintek MT8090XE) | – | 64 PDF | project files | – | Applicability to the pilot boiler not verified |
| S3 | LAMTEC Manual, ETAMATIC OEM / ETAMATIC S OEM (full) | DLT2008-16-aEN-067, ©2016 | 160 PDF | `sources/` in this repo | PDF = printed + 1 (checked PDF 7, 11, 39, 77, 78, 152) | Full manual. §1.1 (p.6 / PDF 7): applies to OEM and S OEM in any configuration |

## Key references in S3

| Item | Section | Printed / PDF |
|---|---|---|
| Validity | §1.1 | 6 / 7 |
| Starting without pilot burner (one safety time) | §4.1 | 10 / 11 |
| Starting with pilot burner (1st and 2nd safety time) | §4.2 | 10 / 11 |
| Recalling fault history | §6.5.1.4 | 38 / 39 |
| Fault code list starts | §10.4 | 76 / 77 |
| 005 – no flame signal during 1st safety time | §10.4 | 76 / 77 |
| **009 – Flame signal does not appear during safety time** | §10.4 | **77 / 78** |

H009 status: code definition found in S3. Waiting for Meni's approval before it becomes `verified`. Still pending: type plate confirming the controller is ETAMATIC OEM / S OEM.
