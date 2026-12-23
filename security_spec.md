# Security Specification — Marginalia Studio

## 1. Data Invariants
1. Every community submission (`questions`, `mediaResponses`, `stances`) must carry `authorId == request.auth.uid`, a verified email (`email_verified == true`), server timestamps (`createdAt == request.time`, `updatedAt == request.time`), initial `upvotesCount == 0`, initial `flagCount == 0`, and `status == 'pending'` (only admins may write `status == 'approved'` directly).
2. Readers may never list or fetch another user's `pending` or `rejected` submission.
3. Upvote and flag actions on an approved submission must atomically create/delete the caller's `/upvotes/{uid}` or `/flags/{uid}` document and adjust the parent counter by exactly `1` in a Firestore batch.
4. `mediaResponses` enforce `30 <= durationSec <= 60`, `consentGiven == true`, valid `https://` download URLs (or safe storage paths), and Storage rules cap uploads to 25 MB `audio/*` or `video/*` under `responses/{uid}/`.
5. No PII (`email`, `phone`, `address`) is stored in public collections (`questions`, `mediaResponses`, `stances`, `prompts`, `settings/moderation`).
6. Admin checks strictly require `request.auth.token.email_verified == true` alongside either the bootstrapped verified admin email or membership in `/admins/{uid}`.

## 2. The "Dirty Dozen" Rejected Payloads
1. **Identity Spoofing on Question Create**: `authorId: "someone-else"` while signed in as `userA` -> `PERMISSION_DENIED`.
2. **Self-Approval Bypass on Create**: `status: "approved"` submitted by non-admin -> `PERMISSION_DENIED`.
3. **Shadow Ghost Field**: `{ ..., isVerified: true }` added to a `questions` create or update -> `PERMISSION_DENIED`.
4. **Client Timestamp Tampering**: `createdAt` set to a past or future timestamp instead of `request.time` -> `PERMISSION_DENIED`.
5. **Unverified Admin Email Spoof**: `token.email == "rashminair.project@gmail.com"` with `email_verified: false` -> `PERMISSION_DENIED`.
6. **ID Poisoning Attack**: Document ID longer than 128 chars or containing special characters (`../../x`) -> `PERMISSION_DENIED`.
7. **Duplicate Upvote Inflation**: Updating `upvotesCount` by `+2` or without creating `/upvotes/{uid}` atomically -> `PERMISSION_DENIED`.
8. **Value Poisoning on Upvote**: Updating `upvotesCount` to `"999"` or a boolean -> `PERMISSION_DENIED`.
9. **Duration Bypass on Booth Upload**: `mediaResponses` create with `durationSec: 12` or `durationSec: 95` -> `PERMISSION_DENIED`.
10. **Consent Bypass on Booth Upload**: `mediaResponses` create with `consentGiven: false` -> `PERMISSION_DENIED`.
11. **Out-of-Range Stance Score**: `stances` create with `score: 150` or `score: -5` -> `PERMISSION_DENIED`.
12. **Blanket List of Pending Queue**: Non-admin issuing `list` query on `questions` without `status == 'approved'` or own `authorId` -> `PERMISSION_DENIED`.
