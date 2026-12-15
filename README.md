# CampusConnect – Placement Management System

A full-stack placement management platform designed to streamline campus recruitment activities by connecting students, recruiters, and placement administrators through a centralized application.

## Overview

CampusConnect simplifies the campus placement process by providing role-based access and dedicated dashboards for different users. Students can explore job opportunities and apply, recruiters can create job drives and manage recruitment activities, and administrators can oversee the placement platform.

The application uses a React frontend, Spring Boot backend, and MySQL database. It is containerized using Docker and orchestrated using Docker Compose.

## Key Features

### Authentication and User Management
- Student and recruiter registration and login.
- JWT-based authentication.
- Role-based access control.
- Email OTP functionality for account verification.
- Separate dashboards for different user roles.

### Student
- Access the student dashboard.
- View available job drives.
- Apply for job opportunities.
- Manage profile information.

### Recruiter
- Access the recruiter dashboard.
- Create and manage job drives.
- View and manage student applications.

### Administration
- Admin and Super Admin roles.
- Initial administrator account provisioning through environment variables.
- Role-based access to administrative dashboards.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, JavaScript, Vite, React Router |
| Backend | Java 21, Spring Boot, Spring Security |
| API | REST APIs, JWT |
| Database | MySQL 8.4, Spring Data JPA, Hibernate |
| Email | Spring Boot Mail, Gmail SMTP |
| Web Server | Nginx |
| Containerization | Docker, Docker Compose |
| Build Tools | Maven, npm |

## Architecture

```text
                 Users
                   |
                   v
            React Frontend
              (Nginx)
                   |
                   v
             /api requests
                   |
                   v
          Spring Boot Backend
                   |
          +--------+--------+
          |                 |
          v                 v
      MySQL Database     Gmail SMTP
          |
          v
      Persistent
       Storage

       Docker Compose
   manages application services
```

## Project Structure

```text
CampusConnect/
│
├── backend/
│   ├── src/
│   ├── Dockerfile
│   └── .dockerignore
│
├── frontend/
│   ├── src/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── .dockerignore
│
├── compose.yaml
├── .env.example
├── .gitignore
└── README.md
```

## Running the Application with Docker

### Prerequisites

Install the following:

- Docker Desktop
- Git

### 1. Clone the repository

```bash
git clone https://github.com/BellamkondaJitendraGopi/CampusConnect-Placement_Management_System.git
cd CampusConnect-Placement_Management_System
```

### 2. Configure environment variables

Create your local environment file from the example:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and provide your own secure values for:

- MySQL database credentials.
- JWT secret.
- Initial Super Admin credentials.
- Initial Admin credentials.
- Gmail SMTP credentials, if email OTP functionality is required.

**Security:** Never commit your `.env` file or expose its credentials publicly.

### 3. Build Docker images

From the project root:

```bash
docker build -t campusconnect-backend:1.0 ./backend
docker build -t campusconnect-frontend:1.0 ./frontend
```

### 4. Start the application

```bash
docker compose up -d
```

Docker Compose starts the MySQL database, Spring Boot backend, and React frontend.

### 5. Access the application

Open the following URL in your browser:

**http://localhost:8090**

### 6. Monitor running containers

```bash
docker compose ps
```

View application logs:

```bash
docker compose logs -f
```

Stop the application:

```bash
docker compose down
```

To rebuild after making source-code changes, rebuild the relevant Docker image and recreate the services:

```bash
docker build -t campusconnect-backend:1.0 ./backend
docker build -t campusconnect-frontend:1.0 ./frontend
docker compose up -d
```

## Docker Implementation

The application uses a multi-container architecture:

- **Frontend:** React application served through Nginx.
- **Backend:** Spring Boot application running on Java 21.
- **Database:** MySQL 8.4 running in a dedicated container.
- **Reverse Proxy:** Nginx forwards `/api/` requests to the backend.
- **Persistent Database:** A named Docker volume stores MySQL data.
- **Upload Storage:** A host-mounted directory preserves uploaded files.

The MySQL database and backend are not directly published to host ports in the provided Compose configuration. The frontend is accessible through port `8090`.

## Security Considerations

- JWT-based authentication.
- Role-based authorization.
- Password encoding.
- Environment-based configuration for sensitive values.
- `.env` excluded from Git tracking.
- Backend container runs as a non-root user.

Use strong credentials and appropriately configure HTTPS, secrets management, and deployment settings before exposing the application publicly.

## Future Enhancements

- Automated testing and CI/CD integration.
- Cloud deployment.
- Enhanced analytics and placement reports.
- Advanced application tracking.
- AI-assisted placement insights.

## Author

**Jitendra Gopi Bellamkonda**

B.Tech – Computer Science and Engineering
KL University

GitHub: [BellamkondaJitendraGopi](https://github.com/BellamkondaJitendraGopi)

---

*CampusConnect is an academic full-stack development project focused on campus recruitment management, backend engineering, and containerized application deployment.*