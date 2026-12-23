# Security & RBAC

## Ownership & Access Control
- **RBAC:** Centralized in `backend/src/main/java/com/utkalcampus/backend/security/RbacPolicy.java` (`assertCanEditProfile`, `assertCanModerateContent`).
- **Profile Isolation:** `isOwnProfile` hides Edit Profile, Settings, and Photo/Cover edit controls on other users' profiles; backend mutations derive the actor strictly from `Authentication`.
- **Input Sanitization:** `InputSanitizer.java` strips HTML tags, control chars, and zero-width Unicode exploits, and restricts URLs to `https://`, `/uploads/`, or `http://localhost`.
- **Privacy:** Email IDs are never returned in `UserProfileResponse` or rendered on any profile page.
