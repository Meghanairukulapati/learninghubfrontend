Learning Platform (Prototype)

This is a minimal prototype demonstrating a student/instructor learning platform.
Features:
- Course listing and details
- Quizzes and simple scoring
- Progress tracking per user
- Simple course material upload for instructors
- HTML certificate generation for completed courses

Quick start (PowerShell):

```powershell
cd .\frontend\learning-platform
npm install
npm start
# open http://localhost:3000 in a browser
```

Notes:
- Data is stored in JSON files under `data/` for demo purposes.
- This is a simple prototype intended as a starting point. For production, add authentication, persistent DB, validation, tests, and more robust file handling.
