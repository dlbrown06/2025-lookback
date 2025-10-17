require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const TWSClient = require('./tws-client');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize TWS Client
let twsClient = null;

async function initializeTWSClient() {
  try {
    const token = process.env.TWS_TOKEN;
    if (!token) {
      throw new Error('TWS_TOKEN not found in environment variables');
    }

    twsClient = new TWSClient(token);
    await twsClient.initialize();
    console.log('TWS Client ready');
  } catch (error) {
    console.error('Failed to initialize TWS Client:', error);
    process.exit(1);
  }
}

// Middleware
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", 'https://cdn.jsdelivr.net'],
      },
    },
  })
);
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());
// Serve React build files
app.use(express.static(path.join(__dirname, 'client/build')));

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'client/build', 'index.html'));
});

// API Routes
app.get('/api/repositories', async (req, res) => {
  try {
    if (!twsClient) {
      return res.status(500).json({ error: 'TWS client not initialized' });
    }

    const response = await twsClient.listRepositories();

    // Transform the config registry response to match frontend expectations
    const repositories = (response.projects || []).map((project) => ({
      name: project.name,
      githubRepoUrl: project.githubRepoUrl,
    }));

    res.json({ repositories });
  } catch (error) {
    console.error('Error fetching repositories:', error);
    res.status(500).json({ error: 'Failed to fetch repositories' });
  }
});

app.get('/api/changelogs', async (req, res) => {
  console.log('\n=== /api/changelogs Endpoint Debug ===');
  console.log('Query parameters received:', req.query);
  console.log('Headers received:', req.headers);

  try {
    if (!twsClient) {
      return res.status(500).json({ error: 'TWS client not initialized' });
    }

    const {
      startDate,
      endDate,
      repositories,
      pageSize = 50,
      pageToken,
    } = req.query;

    const filter = {};

    // Add timestamp filtering (RFC 3339 format for ConnectRPC)
    if (startDate || endDate) {
      filter.timestampRange = {};
      if (startDate) {
        filter.timestampRange.start = new Date(startDate).toISOString();
      }
      if (endDate) {
        filter.timestampRange.end = new Date(endDate).toISOString();
      }
    }

    // Add repository filtering
    if (repositories) {
      const repoList = Array.isArray(repositories)
        ? repositories
        : [repositories];

      // Convert GitHub HTTPS URLs to git SSH format expected by the API
      // From: https://github.pie.apple.com/tws/tws-gateway
      // To: git@github.pie.apple.com:tws/tws-gateway.git
      filter.gitUrls = repoList.map((url) => {
        if (url.startsWith('https://github.')) {
          const urlObj = new URL(url);
          const hostname = urlObj.hostname;
          const pathname = urlObj.pathname.replace(/^\//, ''); // Remove leading slash
          return `git@${hostname}:${pathname}.git`;
        }
        return url; // Return as-is if not a GitHub HTTPS URL
      });
    }

    console.log('Constructed filter:', JSON.stringify(filter, null, 2));

    // Use the new pagination method to collect all results
    const result = await twsClient.listAllChangelogs(
      filter,
      100,
      (progress) => {
        console.log(
          `Fetching page ${progress.currentPage}, collected ${progress.totalCollected} changelogs so far...`
        );
      }
    );

    res.json({
      changelogs: result.changelogs,
      totalCount: result.totalCount,
      totalPages: result.totalPages,
      message: `Collected ${result.totalCount} changelogs across ${result.totalPages} pages`,
    });
  } catch (error) {
    console.error('Error fetching changelogs:', error);
    res.status(500).json({ error: 'Failed to fetch changelogs' });
  }
});

// Catch-all handler: send back React's index.html file for any non-API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'client/build', 'index.html'));
});

// Initialize and start server
async function startServer() {
  await initializeTWSClient();

  app.listen(PORT, () => {
    console.log(`TWS Changelog Analyzer server running on port ${PORT}`);
    console.log(`Open http://localhost:${PORT} to view the application`);
  });
}

// Start the application
startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down server gracefully...');
  process.exit(0);
});

module.exports = app;
