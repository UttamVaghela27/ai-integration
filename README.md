# NexusAI — Unified AI Model Integration Platform

A full-stack MERN (MongoDB, Express, React, Node.js) AI chat and model integration platform supporting **OpenAI**, **NVIDIA NIM**, and **OpenRouter** through a unified provider architecture.

---

## Features

- **Unified Multi-Provider Architecture**: Connect seamlessly to OpenAI, NVIDIA NIM (`build.nvidia.com`), and OpenRouter behind a single normalized backend interface.
- **Dynamic Model Discovery & Refresh**: Fetches live model catalogs from provider `/models` endpoints, normalizes metadata, caches results with a 5-minute TTL, and supports manual refresh with loading, empty, and error retry states.
- **Transparent Suggested Model Engine**: Recommends models across 5 task categories (**General purpose**, **Coding**, **Fast response**, **Cost-effective**, and **Long context**) using verified provider metadata and clearly labeled heuristics/fallbacks when metadata is unavailable.
- **Full AI Chat Workspace**:
  - Real-time Server-Sent Events (SSE) streaming with automatic non-streaming fallback
  - Stop generation support (`AbortController`)
  - Markdown rendering (`react-markdown` + `remark-gfm`) with copyable syntax-formatted code blocks
  - Conversation creation, persistence, renaming, clearing, and deletion
- **User Authentication & Settings**:
  - JWT authentication with `bcryptjs` password hashing
  - Per-user conversation isolation and persisted user preferences (`selectedProvider`, `selectedModel`, `theme`)
- **Modern Responsive UI**: Light and dark themes, collapsible mobile drawer sidebar, searchable model selector, model details modal, and toast notifications.

---

## Technology Stack

### Frontend
- React 19 + Vite
- React Router v7
- Tailwind CSS v4
- Axios + Fetch Streams (SSE)
- Lucide React icons
- `react-markdown` + `remark-gfm`

### Backend
- Node.js (ES Modules) + Express.js
- OpenAI Node SDK (for OpenAI-compatible `/chat/completions`)
- Axios (for provider `/models` discovery)
- Mongoose + MongoDB (local or MongoDB Atlas)
- `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `dotenv`

### Testing
- Node.js built-in test runner (`node --test`)
- `supertest`
- `mongodb-memory-server`

---

## Folder Structure

```text
ai-model-platform/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChatInput.jsx
│   │   │   ├── ChatMessage.jsx
│   │   │   ├── ErrorMessage.jsx
│   │   │   ├── LoadingIndicator.jsx
│   │   │   ├── ModelCard.jsx
│   │   │   ├── ModelSelector.jsx
│   │   │   ├── Navbar.jsx
│   │   │   ├── ProviderSelector.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   └── SuggestedModel.jsx
│   │   ├── context/
│   │   │   ├── AiWorkspaceContext.jsx
│   │   │   ├── AuthContext.jsx
│   │   │   └── ToastContext.jsx
│   │   ├── pages/
│   │   │   ├── Chat.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Models.jsx
│   │   │   ├── Register.jsx
│   │   │   └── Settings.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── eslint.config.js
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── config/
│   │   ├── database.js
│   │   └── env.js
│   ├── controllers/
│   │   ├── aiController.js
│   │   ├── authController.js
│   │   ├── conversationController.js
│   │   └── settingsController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── errorMiddleware.js
│   ├── models/
│   │   ├── Conversation.js
│   │   ├── User.js
│   │   └── UserSettings.js
│   ├── routes/
│   │   ├── aiRoutes.js
│   │   ├── authRoutes.js
│   │   ├── conversationRoutes.js
│   │   └── settingsRoutes.js
│   ├── services/
│   │   ├── aiService.js
│   │   ├── modelService.js
│   │   └── providers/
│   │       ├── baseProvider.js
│   │       ├── nvidiaProvider.js
│   │       ├── openaiProvider.js
│   │       └── openrouterProvider.js
│   ├── tests/
│   │   ├── api.test.js
│   │   └── providers.test.js
│   ├── utils/
│   │   ├── AppError.js
│   │   └── asyncHandler.js
│   ├── .env.example
│   ├── .gitignore
│   ├── app.js
│   ├── package.json
│   └── server.js
├── .gitignore
├── package.json
└── README.md
```

---

## Installation

1. Install root, backend, and frontend dependencies:

```bash
npm run install:all
```

---

## MongoDB Configuration

You can use either **Local MongoDB** or **MongoDB Atlas**:

- **Local MongoDB**: Ensure `mongod` is running locally on port `27017` and set:
  ```env
  MONGODB_URI=mongodb://127.0.0.1:27017/ai_model_platform
  ```
- **MongoDB Atlas**: Create a cluster on MongoDB Atlas, obtain your connection string, and set:
  ```env
  MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/ai_model_platform?retryWrites=true&w=majority
  ```
- **Local Evaluation Fallback (Optional)**: If you do not have MongoDB installed locally during evaluation, you can set `ALLOW_IN_MEMORY_FALLBACK=true` in `server/.env` (development only) to start an ephemeral in-memory MongoDB instance automatically when port `27017` is unreachable.

---

## Environment Variable Setup

### 1. Backend (`server/.env`)

Copy `server/.env.example` to `server/.env` and fill in your values:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/ai_model_platform
JWT_SECRET=replace_with_secure_random_secret
OPENAI_API_KEY=your_openai_api_key
NVIDIA_API_KEY=your_nvidia_api_key
OPENROUTER_API_KEY=your_openrouter_api_key
CLIENT_URL=http://localhost:5173
ALLOW_IN_MEMORY_FALLBACK=false
```

### 2. Frontend (`client/.env`)

Copy `client/.env.example` to `client/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

> **Security Note:** Never place AI provider API keys inside `client/.env` or prefix them with `VITE_`. All provider API keys stay strictly on the Express backend.

---

## API Key Setup

1. **OpenAI**: Create a key at https://platform.openai.com/api-keys and set `OPENAI_API_KEY`.
2. **NVIDIA NIM**: Generate an API key at https://build.nvidia.com and set `NVIDIA_API_KEY`.
3. **OpenRouter**: Create a key at https://openrouter.ai/keys and set `OPENROUTER_API_KEY`.

Restart the backend server after updating `server/.env`.

---

## Running Frontend and Backend

Start both backend (`http://localhost:5000`) and frontend (`http://localhost:5173`) concurrently from the root directory:

```bash
npm run dev
```

Build the frontend for production:

```bash
npm run build
```

---

## AI Provider Architecture & Endpoints

All providers implement the same internal interface in `server/services/providers/baseProvider.js`:

| Provider   | Base URL                              | Models Endpoint | Chat Endpoint           |
| ---------- | ------------------------------------- | --------------- | ----------------------- |
| OpenAI     | `https://api.openai.com/v1`           | `GET /models`   | `POST /chat/completions`|
| NVIDIA NIM | `https://integrate.api.nvidia.com/v1` | `GET /models`   | `POST /chat/completions`|
| OpenRouter | `https://openrouter.ai/api/v1`        | `GET /models`   | `POST /chat/completions`|

### REST API Routes

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **AI**: `GET /api/ai/providers`, `GET /api/ai/models/:provider`, `GET /api/ai/suggested/:provider`, `POST /api/ai/chat`
- **Conversations**: `GET /api/conversations`, `POST /api/conversations`, `GET /api/conversations/:id`, `PUT /api/conversations/:id`, `DELETE /api/conversations/:id`
- **Settings**: `GET /api/settings`, `PUT /api/settings`

---

## Model Refresh, Suggestions & Selection

- **Dynamic Refresh**: Clicking **Refresh** in the model selector or AI Models page calls `GET /api/ai/models/:provider?refresh=true`, bypassing the 5-minute in-memory cache and normalizing the latest provider catalog.
- **Suggested Models**: `GET /api/ai/suggested/:provider` evaluates normalized model metadata (capabilities, description, pricing, context length). When a provider API does not expose pricing or latency metadata, heuristics and fallbacks are explicitly labeled in the UI.
- **Model Selection**: Switching providers automatically loads that provider's models, clears invalid cross-provider selections, and saves preferences to MongoDB (`UserSettings`).

---

## Testing

### Automated Backend Tests (Mocked Providers + In-Memory MongoDB)

Run the automated unit and API integration tests:

```bash
npm test
```

The test suite uses mocked provider HTTP/SDK responses and `mongodb-memory-server` to verify:
- Provider configuration and unsupported provider rejection
- Model normalization across OpenAI, NVIDIA NIM, and OpenRouter
- Dynamic model fetching, caching, and manual refresh
- Suggested model selection across all 5 categories
- Error mapping (missing API key, invalid API key, rate limits, timeouts)
- Chat payload validation and cross-provider model rejection
- User registration, login, JWT protection, and password hash exclusion
- Conversation ownership isolation across users
- User settings persistence

### Live Provider Verification

Once you have added real API keys to `server/.env`:
1. Start the app with `npm run dev`.
2. Register or log in at `http://localhost:5173`.
3. Select a configured provider (**OpenRouter**, **OpenAI**, or **NVIDIA NIM**) and click **Refresh** to fetch live models.
4. Choose a model (or select a suggested model) and send a chat prompt to verify live AI streaming and MongoDB conversation persistence.

---

## Troubleshooting

- **MongoDB connection failed on startup**: Verify MongoDB is running on `127.0.0.1:27017` or check your Atlas `MONGODB_URI`. For quick local evaluation without installing MongoDB, set `ALLOW_IN_MEMORY_FALLBACK=true` in `server/.env`.
- **`API key is not configured on the server`**: Add the corresponding key (`OPENAI_API_KEY`, `NVIDIA_API_KEY`, or `OPENROUTER_API_KEY`) to `server/.env` and restart the server.
- **CORS error in browser**: Ensure `CLIENT_URL` in `server/.env` matches your Vite dev URL (`http://localhost:5173`).
