## SQL-Builder-Flow
# SQL Builder Flow

A visual, AI-powered SQL query builder built with **Next.js**, **React Flow**, and **Claude (Anthropic)**. Construct complex SQL queries by dragging and dropping nodes onto a canvas — no manual SQL writing required.

🔗 **Live Demo:** [sql-builder-flow.anubhavghosh.in](https://sql-builder-flow.anubhavghosh.in)

---

## ✨ Features

- 🎨 **Visual Query Canvas** — Build SQL queries by connecting nodes on an interactive flow-based canvas powered by React Flow
- 🤖 **AI-Powered Generation** — Describe your query in plain English and let Claude (Anthropic) generate the SQL for you
- 🖱️ **Drag & Drop Interface** — Intuitively arrange tables, columns, filters, and joins using dnd-kit
- 🧩 **Node-Based Architecture** — Each SQL clause (SELECT, WHERE, JOIN, GROUP BY, etc.) is represented as a composable node
- 🗄️ **Multi-Database Support** — Connect to PostgreSQL databases directly; Mongoose support for MongoDB
- ✅ **SQL Parsing & Validation** — Real-time SQL parsing via `node-sql-parser` with formatted output using `sql-formatter`
- 📦 **Global State Management** — Powered by Zustand for predictable, lightweight state across the builder
- 🚀 **Production Ready** — Built on Next.js 15 with TypeScript, Tailwind CSS, and deployed on Vercel

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| UI / Canvas | React Flow, Tailwind CSS, Lucide React |
| Drag & Drop | dnd-kit (core, sortable, modifiers) |
| AI | Anthropic Claude (`@anthropic-ai/sdk`) |
| SQL Utilities | node-sql-parser, sql-formatter |
| State | Zustand |
| Database | PostgreSQL (`pg`), Mongoose (MongoDB) |
| Deployment | Vercel |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- An Anthropic API key (for AI features)
- PostgreSQL instance (optional, for DB connection features)

### Installation

```bash
# Clone the repository
git clone https://github.com/Anubhav-Ghosh1/SQL-Builder-Flow.git
cd SQL-Builder-Flow

# Install dependencies
npm install
```

### Environment Variables

Create a `.env.local` file in the root directory:

```env
ANTHROPIC_API_KEY=your_anthropic_api_key_here
DATABASE_URL=your_postgresql_connection_string   # optional
MONGODB_URI=your_mongodb_connection_string       # optional
```

### Running Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📁 Project Structure

```
SQL-Builder-Flow/
├── app/              # Next.js App Router pages and API routes
├── components/       # React components (nodes, canvas, sidebar, toolbar)
├── lib/              # Utility functions, DB clients, AI integration
├── store/            # Zustand state management
├── types/            # TypeScript type definitions
└── ...config files
```

---

## 🧠 How It Works

1. **Visual Builder** — Drag SQL clause nodes (Table, Column, Filter, Join, etc.) onto the canvas and connect them to define relationships and query structure.
2. **AI Assistant** — Type a natural language description of your query (e.g., *"Get all orders placed in the last 30 days grouped by customer"*) and Claude generates the SQL for you.
3. **Parse & Format** — The generated or built query is parsed and formatted in real time, with syntax validation.
4. **Execute** — Connect to your PostgreSQL database and run the query directly from the interface.

---

## 📜 Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
```

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to open an issue or submit a pull request.

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m 'Add my feature'`
4. Push to the branch: `git push origin feature/my-feature`
5. Open a Pull Request

---

## 👤 Author

**Anubhav Ghosh**

- GitHub: [@Anubhav-Ghosh1](https://github.com/Anubhav-Ghosh1)
- LinkedIn: [anubhav-ghosh11](https://linkedin.com/in/anubhav-ghosh11)
- Portfolio: [portfolio.anubhavghosh.in](https://portfolio.anubhavghosh.in)

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).
![SQL-Builder-Flow](https://socialify.git.ci/Anubhav-Ghosh1/SQL-Builder-Flow/image?language=1&name=1&owner=1&stargazers=1&theme=Dark)
