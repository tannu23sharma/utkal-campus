# Utkal Campus — Backend API

Spring Boot REST API powering **Utkal Campus**, a student network and academic resource hub for Utkal University (Vani Vihar, Bhubaneswar).

## Tech Stack
* **Java 21** & **Spring Boot 3+**
* **Spring Security** (Stateless JWT + Google OAuth 2.0 ID Token Verification)
* **Spring Data JPA / Hibernate**
* **MySQL 8**
* **Local Multipart File Storage** (`/uploads` for Lost & Found images and academic PDFs)

## Features Implemented
* **Authentication & Onboarding:** Email/password auth, Google Sign-In (`/api/auth/google`), profile completion flow, and auto-generated unique Campus IDs (`UTK-XXXXXX`).
* **Campus Feed:** Global & Department-scoped feeds, category filtering (`ANNOUNCEMENT`, `QUESTION`, `LOST_AND_FOUND`), keyword search, timeframe filters (`ALL`, `WEEK`, `MONTH`), image uploads, Lost & Found status resolution (`PENDING` -> `RESOLVED`), inline editing, likes, and non-anonymous nested comment replies.
* **Resources Vault:** Upload, search, and filter PYQs, Notes, and Syllabi across all Utkal University departments and semesters (1–10).
* **Notifications & Profile:** Real-time reply alerts (`/api/notifications`) and personal user profile management (`/api/profile`).

---

## Local Setup Guide

### 1. Prerequisites
* **JDK 21** (or 17+)
* **Maven** (or use the included `./mvnw` wrapper)
* **MySQL 8** running locally on port `3306`

### 2. Create the Local Database
Open MySQL Workbench or the MySQL CLI and run:
```sql
CREATE DATABASE utkal_campus;
```
*(Hibernate `ddl-auto=update` will automatically generate all tables on startup.)*

### 3. Configure `application.properties`
1. Copy `src/main/resources/application.properties.example` to `src/main/resources/application.properties`.
2. Fill in your local MySQL credentials, a 32+ character JWT secret, and your Google OAuth Client ID:
```properties
spring.application.name=backend

spring.datasource.url=jdbc:mysql://localhost:3306/utkal_campus
spring.datasource.username=YOUR_LOCAL_MYSQL_USERNAME
spring.datasource.password=YOUR_LOCAL_MYSQL_PASSWORD

spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=true

spring.servlet.multipart.max-file-size=25MB
spring.servlet.multipart.max-request-size=25MB
server.tomcat.max-swallow-size=-1

jwt.secret=REPLACE_WITH_AT_LEAST_32_CHAR_SECRET_KEY
jwt.expiration=86400000

google.client-id=YOUR_GOOGLE_CLIENT_https://googleusercontent.com
```
*(Note: If using a shared Google Client ID in Testing mode, ask the project owner to add your Gmail under **Google Cloud Console -> Audience -> Test users**.)*

### 4. Run the Server
Run `BackendApplication` in IntelliJ IDEA, or via terminal:
```bash
./mvnw spring-boot:run
```
The API will start on **`http://localhost:8080`**.

---

## Key API Endpoints
* `POST /api/auth/register` — Register with email & password
* `POST /api/auth/login` — Login with email & password
* `POST /api/auth/google` — Sign in / register via Google ID token
* `GET /api/posts` — Fetch filtered feed (`visibility`, `category`, `search`, `timeframe`)
* `POST /api/posts` — Create post (`multipart/form-data`)
* `PUT /api/posts/{id}` & `DELETE /api/posts/{id}` — Edit or delete own post
* `POST /api/posts/{id}/like` — Toggle like
* `GET /api/posts/{id}/comments` & `POST /api/posts/{id}/comments` — Threaded comments & replies
* `DELETE /api/posts/comments/{commentId}` — Delete own comment/reply
* `GET /api/resources` & `POST /api/resources` — Browse, search, and upload academic files
* `GET /api/profile` & `PUT /api/profile` — View/update student profile, posts & uploads
* `GET /api/notifications` & `PATCH /api/notifications/read-all` — Fetch & mark reply alerts as read
