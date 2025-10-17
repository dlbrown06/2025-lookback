# TWS Changelog Analyzer

A web application for analyzing TWS (Team Workflow System) Changelogs with date range and repository filtering capabilities.

## Features

- **Date Range Filtering**: Search changelogs between specific start and end dates
- **Repository Multi-Selection**: Filter changelogs by one or multiple repositories
- **Automatic Pagination**: Automatically collects all results by paging through the API (100 items per page)
- **Real-time Data**: Connects to TWS API using gRPC to fetch live changelog data
- **Responsive UI**: Modern Bootstrap-based interface with interactive filters
- **Authentication**: Secure TWS token-based authentication

## Prerequisites

- Node.js (version 14 or higher)
- Valid TWS authentication token
- Access to TWS services

## Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file with your TWS token:
   ```
   TWS_TOKEN=your_tws_token_here
   ```

## Usage

1. Start the server:
   ```bash
   npm start
   ```

2. Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

3. Use the interface to:
   - Set start and end dates for filtering
   - Select repositories from the dropdown (multi-select supported)
   - Click "Search Changelogs" to fetch and display results
   - The application automatically pages through all available results (100 items per page)
   - View changelog details including repository, version, content, and timestamp
   - See pagination summary showing total count and pages processed

## API Endpoints

- `GET /` - Main application interface
- `GET /api/repositories` - List all available repositories
- `GET /api/changelogs` - Search changelogs with filters

### Query Parameters for `/api/changelogs`:

- `startDate` - Start date in YYYY-MM-DD format
- `endDate` - End date in YYYY-MM-DD format  
- `repositories` - Repository git URLs (can be specified multiple times)
- `pageSize` - Number of results per page (default: 50)
- `pageToken` - Pagination token for next page

## TWS Integration

This application integrates with the TWS Changelog service using:

- **ChangelogService.ListRepositories** - Fetches available repositories
- **ChangelogService.ListChangelogs** - Searches changelogs with filters including:
  - Timestamp range filtering
  - Repository git URL filtering
  - Automatic pagination support (100 items per page)
- **Automatic Result Collection** - Pages through all available results and presents them as a single dataset

## Development

For development with auto-reload:

```bash
npm run dev
```

## Architecture

- **Frontend**: Bootstrap 5, vanilla JavaScript with pagination progress indicators
- **Backend**: Express.js server with automatic pagination handling
- **TWS Integration**: gRPC client with authentication and intelligent pagination
- **Authentication**: Bearer token via environment variables

## Security Features

- Helmet.js for security headers
- CORS enabled
- Content Security Policy configured
- Environment-based token management

## Error Handling

- Graceful error handling for API failures
- User-friendly error messages in the UI
- Server-side error logging
- Automatic retry capabilities

## Project Structure

```
├── server.js              # Main Express server
├── tws-client.js          # TWS gRPC client implementation
├── package.json           # Dependencies and scripts
├── .env                   # Environment variables (TWS token)
├── public/
│   └── index.html         # Main web interface
└── README.md             # This documentation
```

## Notes

- The application connects to the real TWS API using your provided authentication token
- Ensure proper network access to TWS services at `https://app.tws.aiml.apple.com`
- Token expiration handling may need to be implemented for long-running sessions
- All data displayed comes directly from the TWS Changelog service