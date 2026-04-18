# 🏠 Urban Company - HouseMate Platform

A professional on-demand home services platform connecting customers with trusted experts.

## 📂 Project Structure

This repository is organized into a clean, separate structure for the frontend and backend:

- **[`frontend/`](./frontend)**: Angular 19 application for both customers and experts.
- **[`backend/`](./backend)**: Node.js server with JSON Server integration, authentication, and file storage.

---

## 🚀 Getting Started

To run the application, you will need to start both the backend and frontend servers in separate terminal windows.

### 1. Backend Server
The backend handles custom authentication, file uploads, and acts as a data provider.

```bash
# Navigate to backend directory
cd backend

# Install dependencies (first time only)
npm install

# Start the server
npm start
```
*API Server runs at: `http://localhost:3000`*

### 2. Frontend Application
The frontend is the user interface for customers and experts to interact with the platform.

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies (first time only)
npm install

# Start the Angular dev server
npm start
```
*Frontend Application runs at: `http://localhost:4200`*

---

## 🛠️ Tech Stack

- **Frontend**: Angular 19, TypeScript, SCSS, RxJS, Reactive Forms.
- **Backend**: Node.js, Express, JSON Server, Multer (for uploads), Cors.
- **Database**: `db.json` (integrated within the backend).

## 🧪 Credentials for Testing

| Role | Phone | Password |
|------|-------|----------|
| **Customer** | `9876543210` | `password123` |
| **Expert** | `9876543211` | `password123` |

---

## 📁 Key Directories

- `frontend/src/app/features/customer`: All customer-related screens and logic.
- `frontend/src/app/features/expert`: All expert-related screens and profiles.
- `backend/uploads`: Destination folder for profile pictures and other assets.
- `backend/db.json`: The source of truth for all users, services, and bookings.

---

**Built with ❤️ for the Urban Company Project**
