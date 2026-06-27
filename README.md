# Full-Stack Blog with Authentication 🚀

A streamlined, full-stack blogging web application built for my internship. This project features robust, stateless JWT user authentication, secure password hashing, and complete CRUD functionality for creating and deleting blog posts.

To optimize codebase maintainability and readability, the core routing, frontend UI layout, server auth-validation, and database transactions are unified within a consolidated architecture.

## 🛠️ Tech Stack

* **Framework:** Next.js (App Router, Server Actions)
* **Database ORM:** Prisma Client
* **Database Engine:** SQLite (Local serverless database)
* **Security:** JSON Web Tokens (via `jose`), `bcryptjs` (Password hashing)
* **Styling:** Tailwind CSS

---

## 📂 Repository Structure

```text
├── app/
│   └── page.tsx          # Unified Single-File Engine (UI, Auth, Backend API)
├── prisma/
│   └── schema.prisma     # Relational Database Models (User & Post)
├── package.json          # Node dependencies & project metadata
└── README.md             # Project documentation
