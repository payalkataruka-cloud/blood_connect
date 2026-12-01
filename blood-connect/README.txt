BLOOD CONNECT — BEGINNER FRONTEND PROJECT

FILES
- index.html              Home page
- donor-register.html     Donor registration
- seeker-register.html    Seeker registration
- find-blood.html         Search donors and send a request
- requests.html           Track full seeker registration details and every request
- dashboard.html          View points, donations and pass claims
- admin.html              Admin dashboard, request approval and complete donor/seeker/request registers
- styles.css              Shared pastel theme and responsive layout
- app.js                  Registration, validation, requests, points and pass logic

HOW TO RUN
1. Extract the ZIP file into a folder.
2. Open index.html in Chrome, Edge or Firefox.
3. Register a donor and a seeker. After seeker registration, use the “Track my record” link shown with the Seeker ID to open the tracker with the ID prefilled.
4. Go to Find Blood, search using the donor's blood group and area, then submit a request with the Seeker ID.
5. Open Admin. The demo PIN is 1234.
6. Click "Approve verified donation" only after verifying the donation. The donor is awarded 10 points (Regular) or 20 points (Emergency) automatically.
7. Open Track My Record and enter the Seeker ID (or use the link shown after registration) to see the complete seeker profile, request totals, individual statuses, dates and accepted-request details. The Admin page shows counts plus full donor, seeker and request registers, including people who have not sent or received a request yet.
8. Open Dashboard and enter the Donor ID. Donation history, points and pass claim history are calculated from saved records.
9. A pass can be claimed for each 50 unclaimed points.

VALIDATION
- Required fields are marked and use HTML required validation.
- Indian mobile numbers must be 10 digits and start with 6, 7, 8 or 9.
- Donor age must be an integer from 18 to 100 in this demo.
- Units must be an integer from 1 to 100.
- Last donation date cannot be in the future.
- IDs must match the generated DONOR-... or SEEKER-... format.

IMPORTANT LIMITATIONS
This is a frontend learning prototype. It uses localStorage, so data stays only in the same browser profile and is not shared between different users/devices. The demo admin PIN is visible in the JavaScript and is not secure. Do not use this version for real patient data, real donor contact data, real donation verification, or emergency coordination. A production version needs a secure backend/database, real authentication and role permissions, audit logs, privacy controls, verified blood-bank integrations and medical/legal review. Demo passes do not guarantee blood availability or represent authorization from Red Cross or any blood bank.
