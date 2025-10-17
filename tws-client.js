class TWSClient {
  constructor(token) {
    this.token = token;
    this.initialized = false;
    // ConnectRPC REST endpoint based on your example
    this.baseUrl = 'https://connectrpc.app.tws.aiml.apple.com';
  }

  async initialize() {
    console.log(
      `Initializing TWS Client with ConnectRPC endpoint: ${this.baseUrl}`
    );
    console.log(`Token length: ${this.token.length}`);
    this.initialized = true;
    console.log('TWS Client initialized successfully with ConnectRPC REST');
  }

  async listRepositories(pageSize = 100, pageToken = '') {
    if (!this.initialized) {
      throw new Error('TWS Client not initialized');
    }

    const request = {
      orders: null, // Optional ordering
      pageSize: pageSize,
      pageToken: pageToken,
    };

    // Use config registry service for projects/repositories
    return await this.callConfigRegistryRPC('ListProjects', request);
  }

  async listChangelogs(filter = {}, pageSize = 100, pageToken = '') {
    if (!this.initialized) {
      throw new Error('TWS Client not initialized');
    }

    const request = {
      orders: null, // Optional ordering
      pageSize: pageSize,
      pageToken: pageToken,
      filter: filter,
    };

    console.log('\n=== ConnectRPC ListChangelogs Request ===');
    console.log('Request:', JSON.stringify(request, null, 2));

    return await this.callConnectRPC('ListChangelogs', request);
  }

  async listAllChangelogs(filter = {}, pageSize = 100, onProgress = null) {
    if (!this.initialized) {
      throw new Error('TWS Client not initialized');
    }

    let allChangelogs = [];
    let nextPageToken = '';
    let totalPages = 0;

    try {
      do {
        totalPages++;
        if (onProgress) {
          onProgress({
            currentPage: totalPages,
            totalCollected: allChangelogs.length,
            status: 'fetching',
          });
        }

        const response = await this.listChangelogs(
          filter,
          pageSize,
          nextPageToken
        );

        if (response.changelogs && response.changelogs.length > 0) {
          allChangelogs = allChangelogs.concat(response.changelogs);
        }

        nextPageToken = response.nextPageToken || '';

        if (onProgress) {
          onProgress({
            currentPage: totalPages,
            totalCollected: allChangelogs.length,
            status: nextPageToken ? 'continuing' : 'complete',
          });
        }

        // Small delay to prevent overwhelming the API
        if (nextPageToken) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      } while (nextPageToken && totalPages < 100); // Safety limit

      return {
        changelogs: allChangelogs,
        totalPages: totalPages,
        totalCount: allChangelogs.length,
      };
    } catch (error) {
      console.error('Error collecting all changelogs:', error);
      throw error;
    }
  }

  async callConnectRPC(method, request) {
    console.log('\n=== ConnectRPC TWS API Call ===');
    console.log(`Method: ${method}`);
    console.log(`Token length: ${this.token.length}`);
    console.log(`Token starts with: ${this.token.substring(0, 20)}...`);

    // ConnectRPC URL format based on your example
    const url = `${this.baseUrl}/tws.changelog.v1.ChangelogService/${method}`;

    const headers = {
      Authorization: `Bearer ${this.token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'TWS-Changelog-Analyzer/1.0',
    };

    console.log(`→ URL: ${url}`);
    console.log(`→ Headers:`, JSON.stringify(headers, null, 2));
    console.log(`→ Body:`, JSON.stringify(request, null, 2));

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(request),
      });

      console.log(`→ Response: ${response.status} ${response.statusText}`);

      if (response.ok) {
        const data = await response.json();
        console.log(`✅ Successfully called ${method}`);
        return data;
      } else {
        const errorText = await response.text();
        console.log(`❌ Error response: ${errorText}`);
        throw new Error(
          `TWS API call failed: ${response.status} ${response.statusText} - ${errorText}`
        );
      }
    } catch (fetchError) {
      console.error(`❌ Fetch error for ${url}:`, fetchError.message);
      throw fetchError;
    }
  }

  async callConfigRegistryRPC(method, request) {
    console.log('\n=== ConnectRPC TWS Config Registry API Call ===');
    console.log(`Method: ${method}`);
    console.log(`Token length: ${this.token.length}`);
    console.log(`Token starts with: ${this.token.substring(0, 20)}...`);

    // ConnectRPC URL format for config registry service
    const url = `${this.baseUrl}/tws.config_registry.project.v1.ProjectService/${method}`;

    const headers = {
      Authorization: `Bearer ${this.token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'TWS-Changelog-Analyzer/1.0',
    };

    console.log(`→ URL: ${url}`);
    console.log(`→ Headers:`, JSON.stringify(headers, null, 2));
    console.log(`→ Body:`, JSON.stringify(request, null, 2));

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(request),
      });

      console.log(`→ Response: ${response.status} ${response.statusText}`);

      if (response.ok) {
        const data = await response.json();
        console.log(`✅ Successfully called config registry ${method}`);
        return data;
      } else {
        const errorText = await response.text();
        console.log(`❌ Error response: ${errorText}`);
        throw new Error(
          `TWS Config Registry API call failed: ${response.status} ${response.statusText} - ${errorText}`
        );
      }
    } catch (fetchError) {
      console.error(`❌ Fetch error for ${url}:`, fetchError.message);
      throw fetchError;
    }
  }
}

module.exports = TWSClient;
