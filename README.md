# StudyBuddy 🎓

An AI-powered interactive learning platform designed for primary and middle school education. Teachers can create engaging classrooms and generate personalized quizzes instantly, while students learn at their own pace with smart, adaptive AI-generated content.

## 🌐 Live Demo

**[study-buddy.zeabur.app](https://study-buddy.zeabur.app)**

---

## 📖 Brief Introduction

**StudyBuddy** transforms traditional classroom learning by using artificial intelligence to create personalized, interactive quizzes on any topic. It solves the challenge of time-consuming lesson preparation and provides instant, adaptive feedback to help students learn more effectively.

---

## ✨ Key Features

- **🤖 AI-Powered Quiz Generation**: Instantly create interactive quizzes on any subject using AI
- **👥 Classroom Management**: Teachers can create and manage multiple virtual classrooms
- **📊 Real-Time Student Tracking**: Monitor student progress and participation live
- **🎯 Personalized Learning**: AI adapts questions based on individual student performance
- **📄 PDF Learning Tools**: Upload documents and automatically generate quizzes and summaries
- **⚡ Solo Learning Mode**: Students can practice independently on any topic at their own pace
- **💬 AI Feedback**: Get instant, detailed feedback on answers to improve learning
- **📈 Performance Analytics**: Track student progress with comprehensive reports and insights
- **🎮 Multiple Question Types**: Engage students with multiple choice, fill-in-the-blank, and ordering questions
- **🔒 Secure Access**: Role-based authentication ensures safe classroom environments

---

## 🛠️ Tech Stack / Core Tools

### AI & Machine Learning
- **OpenAI GPT**: Powers intelligent quiz generation and personalized feedback
- **SiliconFlow API**: Alternative AI provider for content generation

### Full-Stack Framework
- **Next.js 15**: Modern React framework for building the web application
- **TypeScript**: Type-safe development for reliability

### Backend & Database
- **Supabase**: PostgreSQL database with real-time capabilities and authentication
- **Row-Level Security**: Ensures data privacy and secure access control

### Document Processing
- **pdf-parse**: Extract and process text from PDF documents for quiz generation

### UI/UX
- **Tailwind CSS**: Modern, responsive design framework
- **Zustand**: Lightweight state management for smooth user experience

### Validation & Security
- **Zod**: Schema validation for secure data handling

## 📋 Prerequisites

Before you begin, ensure you have the following installed:
- **Node.js** (v18 or higher)
- **npm** or **yarn**
- **Supabase Account** (free tier available)
- **OpenAI API Key** or **SiliconFlow API Key**

## 🚀 Installation

1. **Clone the repository**
```bash
git clone <your-repo-url>
cd StudyBuddy
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**

Create a `.env.local` file in the root directory:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# AI API Configuration (Choose one)
# Option 1: OpenAI
OPENAI_API_KEY=your_openai_api_key

# Option 2: SiliconFlow
SILICONFLOW_API_KEY=your_siliconflow_api_key

# Application URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## 🗄️ Database Setup

### 1. Create Supabase Project
1. Go to [Supabase](https://supabase.com/)
2. Create a new project
3. Copy your project URL and API keys to `.env.local`

### 2. Run Database Migrations

Execute the following SQL files in your Supabase SQL Editor in order:

```bash
supabase/migrations/001_initial_schema.sql
supabase/migrations/002_classrooms.sql
supabase/migrations/003_add_classroom_members_rpc.sql
supabase/migrations/004_classroom_runs.sql
supabase/migrations/005_run_participants.sql
supabase/migrations/006_run_submissions.sql
supabase/migrations/007_get_student_submissions.sql
supabase/migrations/008_pdf_summaries.sql
supabase/migrations/009_pdf_quiz_sessions.sql
```

### 3. Run Setup Scripts

After migrations, run these setup scripts:

**For core functionality:**
```sql
-- Run in Supabase SQL Editor
RUN_THIS_NOW.sql
```

**For PDF Quiz feature:**
```sql
-- Run in Supabase SQL Editor
SETUP_PDF_QUIZ.sql
```

**For PDF Summarizer:**
```sql
-- Run in Supabase SQL Editor
supabase/setup_pdf_summarizer.sql
```

## 🏃 Running the Application

### Development Mode
```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build
```bash
npm run build
npm run start
```

### Linting
```bash
npm run lint
```

## 📁 Project Structure

```
StudyBuddy/
├── app/                          # Next.js app directory
│   ├── api/                      # API routes
│   │   ├── adapt/                # Quiz adaptation endpoints
│   │   ├── classrooms/           # Classroom management
│   │   ├── generate/             # Content generation
│   │   ├── pdf/                  # PDF processing
│   │   ├── pdf-quiz/             # PDF quiz features
│   │   ├── quiz/                 # Quiz operations
│   │   ├── runs/                 # Session management
│   │   ├── solo/                 # Solo learning mode
│   │   ├── student/              # Student endpoints
│   │   └── teacher/              # Teacher endpoints
│   ├── auth/                     # Authentication pages
│   ├── student/                  # Student dashboard & features
│   ├── teacher/                  # Teacher dashboard & features
│   └── session/                  # Learning session interface
├── components/                   # React components
│   ├── blocks/                   # Question type components
│   ├── quiz/                     # Quiz display components
│   └── teacher/                  # Teacher-specific components
├── lib/                          # Library code
│   ├── quizv2/                   # Quiz generation & grading
│   └── supabase/                 # Supabase client
├── src/                          # Source utilities
│   ├── components/               # Shared components
│   └── lib/                      # Core libraries
└── supabase/                     # Database files
    └── migrations/               # SQL migrations
```

## 🎯 Key Features Explained

### AI-Powered Quiz Generation
The platform uses OpenAI or SiliconFlow APIs to generate contextually relevant questions based on:
- Topic input
- Difficulty level
- Student performance history
- Adaptive learning algorithms

### Question Types
1. **Multiple Choice**: Traditional multiple-choice questions
2. **Fill in the Blank**: Complete sentences with missing words
3. **Ordering**: Arrange items in correct sequence

### Classroom Sessions
Teachers can:
1. Create a classroom
2. Share join codes with students
3. Start live quiz sessions
4. Monitor real-time submissions
5. View aggregated results and provide feedback

### Solo Learning Mode
Students can:
1. Enter any topic
2. Start a personalized learning session
3. Progress through AI-generated questions
4. Receive immediate feedback
5. Track their learning history

### PDF Integration
- **Upload PDFs**: Teachers can upload learning materials
- **AI Summarization**: Generate concise summaries of PDF content
- **Quiz Generation**: Create quizzes based on PDF material
- **Document Management**: Organize and access learning resources

## 🔑 API Routes Overview

### Quiz Operations
- `POST /api/generate` - Generate AI quiz questions
- `POST /api/quiz/generate` - Generate quiz for classroom
- `POST /api/quiz/submit` - Submit quiz answers
- `POST /api/quiz/grade` - Grade quiz submissions
- `GET /api/quiz/results` - Get quiz results

### Classroom Management
- `POST /api/classrooms/create` - Create new classroom
- `GET /api/teacher/my-classrooms` - List teacher's classrooms
- `GET /api/student/classrooms` - List student's classrooms
- `DELETE /api/classrooms/delete` - Remove classroom

### Session Management
- `POST /api/runs/start` - Start quiz session
- `POST /api/runs/end` - End quiz session
- `GET /api/runs/getActive` - Get active session

### PDF Operations
- `POST /api/pdf/summarize` - Generate PDF summary
- `POST /api/pdf-quiz/start` - Start PDF-based quiz
- `POST /api/pdf-quiz/submit` - Submit PDF quiz answers
- `GET /api/pdf-quiz/history` - View PDF quiz history

### Analytics
- `GET /api/teacher/scores` - View student scores
- `GET /api/teacher/student-results` - Detailed student analytics
- `GET /api/student/history` - Student's submission history

## 🔐 Authentication & Authorization

The platform uses Supabase Auth with role-based access control:

- **Teacher Role**: Full access to classroom management and analytics
- **Student Role**: Access to learning features and personal history
- **Row Level Security (RLS)**: Database-level security policies ensure data isolation

## 🐛 Troubleshooting

### Database Issues
If you encounter database errors:
1. Run `RUN_THIS_NOW.sql` in Supabase SQL Editor
2. Check Supabase logs for errors
3. Verify all migrations are applied

### No Submissions Showing
1. Ensure students click "Submit" button
2. Check `run_submissions` table exists
3. Verify RLS policies are active
4. Check that `run_id` matches between submissions and sessions

### PDF Upload Errors
1. Ensure PDF is not corrupted
2. Check file size limits
3. Verify `pdf_summaries` table exists
4. Check API key configuration for AI processing

## 📝 Environment Variables Reference

| Variable | Description | Required |
|----------|-------------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key | Yes |
| `OPENAI_API_KEY` | OpenAI API key | One of two |
| `SILICONFLOW_API_KEY` | SiliconFlow API key | One of two |
| `NEXT_PUBLIC_APP_URL` | Application URL | Yes |

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- **Next.js** team for the amazing framework
- **Supabase** for backend infrastructure
- **OpenAI & SiliconFlow** for AI capabilities that power intelligent learning
- Teachers and students who inspire better educational technology

## 📞 Support

For issues and questions:
1. Check the troubleshooting section above
2. Review SQL setup files in the `supabase/` directory
3. Check Supabase logs for detailed error information
4. Open an issue in the repository

---

**Built with ❤️ to empower teachers and inspire young learners**  
*Making AI-powered education accessible for primary and middle schools*

