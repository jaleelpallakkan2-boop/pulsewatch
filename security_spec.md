# PulseWatch Security Specification

## Data Invariants
1. A `UserProfile` document under `/users/{userId}` can only be read or written by the verified authenticated user whose `uid` equals `{userId}` and `data.uid`.
2. An `EmergencyContact` under `/users/{userId}/contacts/{contactId}` requires the parent `/users/{userId}` profile to exist and enforces `ownerId == request.auth.uid`.
3. An `EmergencyIncident` under `/incidents/{incidentId}` contains no phone PII, bounds `notifiedEmails` to at most 5 strings, locks terminal states (`resolved`, `false_alarm`), and restricts updates strictly to the owner or a notified verified contact acknowledging the alert.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `/users/user123` -> `PERMISSION_DENIED`
2. Authenticated read of `/users/otherUser` -> `PERMISSION_DENIED`
3. Creating `/users/user123` with unverified email -> `PERMISSION_DENIED`
4. Shadow field injection (`isAdmin: true`) in `/users/user123` -> `PERMISSION_DENIED`
5. Spoofed `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
6. Mutating immutable `createdAt` or `uid` on update -> `PERMISSION_DENIED`
7. Creating contact under `/users/user123/contacts/c1` without parent profile -> `PERMISSION_DENIED`
8. Blanket list query on `/incidents` by unrelated user -> `PERMISSION_DENIED`
9. Creating incident with terminal status `'resolved'` directly -> `PERMISSION_DENIED`
10. Injecting oversized 2KB string into `locationLabel` -> `PERMISSION_DENIED`
11. Notified contact trying to change `ownerId` or `pulseBpm` -> `PERMISSION_DENIED`
12. Updating an incident whose status is already `'resolved'` -> `PERMISSION_DENIED`
