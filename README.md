# Local Loan Tracker 💸

Local Loan Tracker is a complete, working, responsive loan installment management web application designed for private money lenders and administrators. Lenders can register borrowers, set weekly repayment contracts, log installment checks, analyze portfolio earnings, and perform full JSON backups directly inside their browser.

## Technical Architecture

* **Frontend**: React (Vite)
* **Backend**: Flask (Python)
* **Storage Model**: Predefined admin users are read from `users_data/users.json` (Vercel serverless read-only). All operational records (borrowers, loans, weekly schedules, payments) are stored **exclusively in the browser's `localStorage`**, namespace-isolated by the logged-in administrator's ID.
* **Authentication**: JWT token-based verification signed on the backend using `JWT_SECRET`.

---

## Important Storage Notice & Limitations ⚠️

Since this application utilizes browser `localStorage`:
1. **Local Only**: All data is saved separately in each browser.
2. **No Automatic Sync**: Data will **not** sync automatically between different computers or mobile phones.
3. **Data Loss Risk**: Clearing browser cache or storage will permanently delete all records.
4. **Regular Backups**: Lenders should regularly export a JSON backup via the **Backup & Restore** page.
5. **Admin Management**: To add, remove, or modify admin accounts, edit `users_data/users.json` and redeploy the application.

---

## Predefined Admin Credentials

* **Admin One**:
  * Username: `admin1`
  * Password: `password`
* **Admin Two**:
  * Username: `admin2`
  * Password: `password`

---

## Local Development Setup

### Prerequisites
* Node.js (v18+)
* Python (3.10+)

### Step 1: Clone and Set Up Backend Environment

1. Navigate to the project root and create a virtual environment:
   ```bash
   python -m venv venv
   ```
2. Activate the virtual environment:
   * **Windows (PowerShell)**:
     ```powershell
     .\venv\Scripts\Activate.ps1
     ```
   * **macOS/Linux**:
     ```bash
     source venv/bin/activate
     ```
3. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Set up local environment variables by copying `.env.example` to `.env`:
   ```bash
   copy .env.example .env
   ```
5. Run the local Flask backend (API server):
   ```bash
   python api/index.py
   ```
   The backend will run on `http://127.0.0.1:5000`.

### Step 2: Set Up Frontend React Server

1. Open another terminal in the root directory.
2. Install dependencies:
   ```bash
   npm install
   ```
   *Note: On Windows PowerShell if script execution is disabled, use:*
   ```bash
   npm.cmd install
   ```
3. Run the Vite development server:
   ```bash
   npm run dev
   ```
   *Note: On Windows PowerShell if script execution is disabled, use:*
   ```bash
   npm.cmd run dev
   ```
   The frontend will run on `http://localhost:5173`. Any API requests to `/api/*` will automatically proxy to the Flask server on port 5000.

---

## Automated Business Logic Tests

A test runner has been included to verify the application's mathematical modeling, date calculations, isolation namespaces, and backup validation schemes. Run it via Node:

```bash
node src/utils/test_loan_logic.js
```

---

## How to Add Admins & Generate Password Hashes

Predefined admin credentials must be hashed using Werkzeug security tools.

### Generating Password Hashes
Run the following Python one-liner to generate a secure Werkzeug hash for a new password (e.g., `my_new_password`):

```bash
python -c "from werkzeug.security import generate_password_hash; print(generate_password_hash('my_new_password'))"
```

### Adding Admin to JSON Database
1. Open [users.json](file:///c:/Users/arunk/Downloads/AI%20Question%20Paper%20Generator/users_data/users.json).
2. Append a new user block using the hash obtained from the script above:
   ```json
   {
     "id": "admin_003",
     "username": "new_admin",
     "displayName": "New Administrator",
     "passwordHash": "scrypt:32768:8:1$...",
     "role": "admin",
     "active": true
   }
   ```
3. Commit and redeploy the application.

---

## Vercel Deployment Instructions

Local Loan Tracker is configured to deploy directly to Vercel combining the Vite Static Build and Serverless Python functions.

### Step 1: Install Vercel CLI (Optional)
```bash
npm install -g vercel
```

### Step 2: Deploy to Vercel
1. Log in to Vercel:
   ```bash
   vercel login
   ```
2. Initialize and deploy a staging instance:
   ```bash
   vercel
   ```
3. Follow the CLI prompts. Set the **Framework Preset** to `Vite`.
4. Deploy to production:
   ```bash
   vercel --prod
   ```

### Step 3: Configure Environment Variables in Vercel Dashboard
In your Vercel Project settings, add:
* `JWT_SECRET`: A long secure random string (e.g., `48d6b7c53d9e8f7a...`) to sign user authentication tokens.

---

## Backup & Restore Policy

* **Exports**: Backups are saved as versioned `.json` payloads containing the administrator ID.
* **Auto Recovery Snapshots**: The application automatically creates a snapshot backup under the key `local_loan_tracker_snapshot_[adminId]` in `localStorage` prior to performing any destructive actions (factory-resetting data or importing backups).
* **Cross-Admin Imports**: If Admin One attempts to upload a backup created by Admin Two, the application will display a warning dialog confirming the merge.

---

## Troubleshooting

1. **Vercel API returns 404/500**: Check that your Vercel deployment correctly reads `vercel.json` rewrites and matches python functions inside the `api/` directory.
2. **CORS Errors during Development**: Ensure Flask runs on port 5000 and Vite uses the proxy configured in `vite.config.js`.
3. **Storage quota limit**: Browsers usually limit `localStorage` to 5MB. If you hit limits, export data, reset, and load smaller portions or clean up attachments.
