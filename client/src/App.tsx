import React, { useState, useEffect } from 'react';
import {
  FileTextIcon,
  FilterIcon,
  SearchIcon,
  RotateCcwIcon,
  CalendarIcon,
  ClockIcon,
  BarChart3Icon,
  UsersIcon,
  GitBranchIcon,
  TagIcon,
  StarIcon,
} from 'lucide-react';
import * as Select from '@radix-ui/react-select';
import * as Label from '@radix-ui/react-label';
import { ChevronDownIcon, CheckIcon } from '@radix-ui/react-icons';
import './App.css';

interface Repository {
  name: string;
  githubRepoUrl: string;
}

interface Changelog {
  repository: {
    gitUrl?: string;
    githubRepoUrl?: string;
  };
  version: string;
  content: string;
  createdOn: string;
}

interface ChangelogResponse {
  changelogs: Changelog[];
  totalCount?: number;
  totalPages?: number;
  message?: string;
}

interface AnalyticsData {
  totalChangelogs: number;
  repositoryStats: Array<{
    name: string;
    count: number;
    percentage: number;
  }>;
  contributors: Array<{
    name: string;
    count: number;
    repositories: string[];
  }>;
  impactfulContributions: Array<{
    contributor: string;
    repository: string;
    content: string;
    impact: string;
    version: string;
    date: string;
  }>;
  timeRange: string;
  topKeywords: Array<{
    keyword: string;
    count: number;
  }>;
}

function App() {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedRepositories, setSelectedRepositories] = useState<string[]>(
    []
  );
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [changelogs, setChangelogs] = useState<Changelog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [totalCount, setTotalCount] = useState<number | undefined>();
  const [totalPages, setTotalPages] = useState<number | undefined>();
  const [progressMessage, setProgressMessage] = useState<string>('');
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [showRepositoryDropdown, setShowRepositoryDropdown] = useState(false);
  const [repositoryFilter, setRepositoryFilter] = useState<string>('');

  useEffect(() => {
    loadRepositories();
    // Set default date range (last 30 days)
    const today = new Date();
    const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    setEndDate(today.toISOString().split('T')[0]);
    setStartDate(thirtyDaysAgo.toISOString().split('T')[0]);
  }, []);

  const loadRepositories = async () => {
    try {
      const response = await fetch('/api/repositories');
      const data = await response.json();
      setRepositories(data.repositories || []);
    } catch (error) {
      console.error('Error loading repositories:', error);
      setError('Failed to load repositories');
    }
  };

  const handleRepositoryToggle = (githubRepoUrl: string) => {
    setSelectedRepositories((prev) =>
      prev.includes(githubRepoUrl)
        ? prev.filter((url) => url !== githubRepoUrl)
        : [...prev, githubRepoUrl]
    );
  };

  const searchChangelogs = async () => {
    setLoading(true);
    setError('');
    setProgressMessage('Collecting all changelogs...');

    try {
      const params = new URLSearchParams();
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      selectedRepositories.forEach((repo) => {
        params.append('repositories', repo);
      });

      const response = await fetch(`/api/changelogs?${params.toString()}`);
      const data: ChangelogResponse = await response.json();

      if (response.ok) {
        const changelogData = data.changelogs || [];
        setChangelogs(changelogData);
        setTotalCount(data.totalCount);
        setTotalPages(data.totalPages);
        setProgressMessage(data.message || '');

        // Analyze the changelogs for insights
        const analyticsData = analyzeChangelogs(changelogData);
        setAnalytics(analyticsData);
      } else {
        setError(data.message || 'Failed to fetch changelogs');
      }
    } catch (error) {
      console.error('Error fetching changelogs:', error);
      setError('Failed to fetch changelogs');
    } finally {
      setLoading(false);
    }
  };

  const clearFilters = () => {
    setStartDate('');
    setEndDate('');
    setSelectedRepositories([]);
    setChangelogs([]);
    setError('');
    setTotalCount(undefined);
    setTotalPages(undefined);
    setProgressMessage('');
    setAnalytics(null);
  };

  const formatRepositoryName = (githubRepoUrl: string) => {
    if (!githubRepoUrl) return 'Unknown Repository';
    return githubRepoUrl
      .replace('https://github.com/apple/', '')
      .replace('.git', '');
  };

  const analyzeChangelogs = (changelogs: Changelog[]): AnalyticsData => {
    if (changelogs.length === 0) {
      return {
        totalChangelogs: 0,
        repositoryStats: [],
        contributors: [],
        impactfulContributions: [],
        timeRange: '',
        topKeywords: [],
      };
    }

    // Repository statistics
    const repoMap = new Map<string, number>();
    const contributorMap = new Map<
      string,
      { count: number; repositories: Set<string> }
    >();
    const keywordMap = new Map<string, number>();

    // Analyze each changelog
    changelogs.forEach((changelog) => {
      const repoName = formatRepositoryName(
        changelog.repository.gitUrl || changelog.repository.githubRepoUrl || ''
      );
      repoMap.set(repoName, (repoMap.get(repoName) || 0) + 1);

      // Extract contributors from content (look for @mentions and "by" patterns)
      const content = changelog.content || '';
      const contributorMatches = content.match(/@([a-zA-Z0-9_-]+)/g) || [];
      const byMatches = content.match(/by @?([a-zA-Z0-9_-]+)/gi) || [];

      const allContributors = [
        ...contributorMatches.map((m) => m.replace('@', '')),
        ...byMatches.map((m) => m.replace(/by @?/i, '')),
      ];

      allContributors.forEach((contributor) => {
        if (!contributorMap.has(contributor)) {
          contributorMap.set(contributor, {
            count: 0,
            repositories: new Set(),
          });
        }
        const contrib = contributorMap.get(contributor)!;
        contrib.count++;
        contrib.repositories.add(repoName);
      });

      // Extract keywords (look for common changelog keywords)
      const keywords =
        content
          .toLowerCase()
          .match(
            /\b(feature|fix|bug|improvement|update|add|remove|refactor|optimize|security|performance|api|ui|ux|test|doc|release)\b/g
          ) || [];
      keywords.forEach((keyword) => {
        keywordMap.set(keyword, (keywordMap.get(keyword) || 0) + 1);
      });
    });

    // Repository stats
    const totalChangelogs = changelogs.length;
    const repositoryStats = Array.from(repoMap.entries())
      .map(([name, count]) => ({
        name,
        count,
        percentage: Math.round((count / totalChangelogs) * 100),
      }))
      .sort((a, b) => b.count - a.count);

    // Contributors
    const contributors = Array.from(contributorMap.entries())
      .map(([name, data]) => ({
        name,
        count: data.count,
        repositories: Array.from(data.repositories),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // Top 10 contributors

    // Top keywords
    const topKeywords = Array.from(keywordMap.entries())
      .map(([keyword, count]) => ({ keyword, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Identify impactful contributions (heuristics based on content analysis)
    const impactfulContributions = changelogs
      .filter((changelog) => {
        const content = changelog.content.toLowerCase();
        return (
          content.includes('security') ||
          content.includes('performance') ||
          content.includes('critical') ||
          content.includes('major') ||
          content.includes('breaking') ||
          content.includes('release') ||
          content.length > 200
        ); // Longer descriptions might indicate more significant changes
      })
      .slice(0, 5) // Top 5 impactful
      .map((changelog) => {
        const content = changelog.content;
        let impact = 'Significant Update';

        if (content.toLowerCase().includes('security'))
          impact = 'Security Enhancement';
        else if (content.toLowerCase().includes('performance'))
          impact = 'Performance Improvement';
        else if (content.toLowerCase().includes('breaking'))
          impact = 'Breaking Change';
        else if (content.toLowerCase().includes('release'))
          impact = 'Release Update';
        else if (content.toLowerCase().includes('critical'))
          impact = 'Critical Fix';

        // Extract contributor from content
        const contributorMatch =
          content.match(/@([a-zA-Z0-9_-]+)/) ||
          content.match(/by @?([a-zA-Z0-9_-]+)/i);
        const contributor = contributorMatch ? contributorMatch[1] : 'Unknown';

        return {
          contributor,
          repository: formatRepositoryName(
            changelog.repository.gitUrl ||
              changelog.repository.githubRepoUrl ||
              ''
          ),
          content:
            content.length > 150 ? content.substring(0, 150) + '...' : content,
          impact,
          version: changelog.version,
          date: formatDate(changelog.createdOn),
        };
      });

    // Time range
    const dates = changelogs
      .map((c) => new Date(c.createdOn))
      .sort((a, b) => a.getTime() - b.getTime());
    const timeRange =
      dates.length > 0
        ? `${dates[0].toLocaleDateString()} - ${dates[
            dates.length - 1
          ].toLocaleDateString()}`
        : '';

    return {
      totalChangelogs,
      repositoryStats,
      contributors,
      impactfulContributions,
      timeRange,
      topKeywords,
    };
  };

  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleString();
    } catch {
      return 'Invalid date';
    }
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="container">
          <h1 className="app-title">
            <FileTextIcon size={32} />
            TWS Changelog Analyzer
          </h1>
          <p className="app-subtitle">
            Analyze and filter TWS repository changelogs by date range and
            repositories
          </p>
        </div>
      </header>

      <main className="container">
        {/* Filters */}
        <section className="filter-section">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <FilterIcon size={20} />
                Filters
              </h2>
            </div>
            <div className="card-content">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  searchChangelogs();
                }}
              >
                <div className="form-grid">
                  <div className="form-field">
                    <Label.Root className="form-label" htmlFor="start-date">
                      Start Date
                    </Label.Root>
                    <input
                      id="start-date"
                      type="date"
                      className="form-input"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <Label.Root className="form-label" htmlFor="end-date">
                      End Date
                    </Label.Root>
                    <input
                      id="end-date"
                      type="date"
                      className="form-input"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <Label.Root className="form-label">Repositories</Label.Root>
                    <div className="multiselect-container">
                      <div
                        className="multiselect-trigger"
                        onClick={() =>
                          setShowRepositoryDropdown(!showRepositoryDropdown)
                        }
                      >
                        <span className="multiselect-placeholder">
                          {selectedRepositories.length === 0
                            ? 'Select repositories...'
                            : `${selectedRepositories.length} repositories selected`}
                        </span>
                        <ChevronDownIcon
                          className={`multiselect-icon ${
                            showRepositoryDropdown ? 'rotated' : ''
                          }`}
                        />
                      </div>

                      {showRepositoryDropdown && (
                        <div className="multiselect-content">
                          <div className="multiselect-search">
                            <input
                              type="text"
                              placeholder="Search repositories..."
                              value={repositoryFilter}
                              onChange={(e) =>
                                setRepositoryFilter(e.target.value)
                              }
                              className="multiselect-search-input"
                            />
                          </div>
                          <div className="multiselect-options">
                            {repositories
                              .filter(
                                (repo) =>
                                  !repositoryFilter ||
                                  (
                                    repo.name ||
                                    formatRepositoryName(repo.githubRepoUrl)
                                  )
                                    .toLowerCase()
                                    .includes(repositoryFilter.toLowerCase())
                              )
                              .map((repo) => (
                                <div
                                  key={repo.githubRepoUrl}
                                  className="multiselect-option"
                                  onClick={() =>
                                    handleRepositoryToggle(repo.githubRepoUrl)
                                  }
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedRepositories.includes(
                                      repo.githubRepoUrl
                                    )}
                                    onChange={() => {}} // Handled by onClick above
                                    className="multiselect-checkbox"
                                  />
                                  <span className="multiselect-option-text">
                                    {repo.name ||
                                      formatRepositoryName(repo.githubRepoUrl)}
                                  </span>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {selectedRepositories.length > 0 && (
                      <div className="tag-list">
                        {selectedRepositories.map((repoUrl) => {
                          const repo = repositories.find(
                            (r) => r.githubRepoUrl === repoUrl
                          );
                          const name =
                            repo?.name || formatRepositoryName(repoUrl);
                          return (
                            <span key={repoUrl} className="tag">
                              {name}
                              <button
                                type="button"
                                className="tag-remove"
                                onClick={() => handleRepositoryToggle(repoUrl)}
                              >
                                ×
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="button-group">
                  <button
                    type="submit"
                    className="button button-primary"
                    disabled={loading}
                  >
                    <SearchIcon size={16} />
                    Search Changelogs
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={clearFilters}
                  >
                    <RotateCcwIcon size={16} />
                    Clear Filters
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>

        {/* Loading */}
        {loading && (
          <section className="loading-section">
            <div className="card">
              <div className="card-content text-center">
                <div className="spinner" />
                <p>{progressMessage}</p>
                <small className="text-muted">
                  This may take a moment as we page through all results (100
                  items per page)
                </small>
              </div>
            </div>
          </section>
        )}

        {/* Error */}
        {error && (
          <section className="error-section">
            <div className="card error">
              <div className="card-content text-center">
                <h3>Error</h3>
                <p>{error}</p>
              </div>
            </div>
          </section>
        )}

        {/* Results */}
        {!loading && !error && changelogs.length === 0 && (
          <section className="empty-section">
            <div className="card">
              <div className="card-content text-center">
                <div className="empty-state-icon">📄</div>
                <h3>No changelogs found</h3>
                <p>Use the filters above to search for changelogs</p>
              </div>
            </div>
          </section>
        )}

        {!loading && changelogs.length > 0 && (
          <section className="results-section">
            {totalCount && totalPages && (
              <div className="alert alert-info">
                <strong>Pagination Complete:</strong> {progressMessage}
              </div>
            )}

            <div className="results-header">
              <h2 className="results-title">
                Found {changelogs.length} changelog
                {changelogs.length !== 1 ? 's' : ''}
              </h2>
            </div>

            {/* Analytics Section */}
            {analytics && (
              <section className="analytics-section">
                <div className="card">
                  <div className="card-header">
                    <h3 className="card-title">
                      <BarChart3Icon size={20} />
                      Analytics Summary
                    </h3>
                  </div>
                  <div className="card-content">
                    <div className="analytics-grid">
                      {/* Overview Stats */}
                      <div className="analytics-card">
                        <div className="analytics-header">
                          <FileTextIcon size={16} />
                          <span>Overview</span>
                        </div>
                        <div className="analytics-stats">
                          <div className="stat">
                            <span className="stat-value">
                              {analytics.totalChangelogs}
                            </span>
                            <span className="stat-label">Total Changelogs</span>
                          </div>
                          <div className="stat">
                            <span className="stat-value">
                              {analytics.repositoryStats.length}
                            </span>
                            <span className="stat-label">Repositories</span>
                          </div>
                          <div className="stat">
                            <span className="stat-value">
                              {analytics.contributors.length}
                            </span>
                            <span className="stat-label">Contributors</span>
                          </div>
                        </div>
                        {analytics.timeRange && (
                          <div className="time-range">
                            <CalendarIcon size={14} />
                            <span>{analytics.timeRange}</span>
                          </div>
                        )}
                      </div>

                      {/* Repository Stats */}
                      <div className="analytics-card">
                        <div className="analytics-header">
                          <GitBranchIcon size={16} />
                          <span>Top Repositories</span>
                        </div>
                        <div className="repository-stats">
                          {analytics.repositoryStats
                            .slice(0, 5)
                            .map((repo, index) => (
                              <div key={index} className="repo-stat">
                                <div className="repo-info">
                                  <span className="repo-name">{repo.name}</span>
                                  <span className="repo-count">
                                    {repo.count} changes
                                  </span>
                                </div>
                                <div className="repo-percentage">
                                  {repo.percentage}%
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>

                      {/* Contributors */}
                      <div className="analytics-card">
                        <div className="analytics-header">
                          <UsersIcon size={16} />
                          <span>Top Contributors</span>
                        </div>
                        <div className="contributor-list">
                          {analytics.contributors
                            .slice(0, 5)
                            .map((contributor, index) => (
                              <div key={index} className="contributor-item">
                                <div className="contributor-info">
                                  <span className="contributor-name">
                                    @{contributor.name}
                                  </span>
                                  <span className="contributor-count">
                                    {contributor.count} contributions
                                  </span>
                                </div>
                                <div className="contributor-repos">
                                  {contributor.repositories
                                    .slice(0, 3)
                                    .map((repo, i) => (
                                      <span key={i} className="repo-badge">
                                        {repo}
                                      </span>
                                    ))}
                                  {contributor.repositories.length > 3 && (
                                    <span className="repo-badge">
                                      +{contributor.repositories.length - 3}{' '}
                                      more
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>

                      {/* Keywords */}
                      <div className="analytics-card">
                        <div className="analytics-header">
                          <TagIcon size={16} />
                          <span>Popular Keywords</span>
                        </div>
                        <div className="keyword-cloud">
                          {analytics.topKeywords.map((keyword, index) => (
                            <span
                              key={index}
                              className="keyword-tag"
                              style={{
                                fontSize: `${Math.min(
                                  1.2,
                                  0.8 +
                                    (keyword.count /
                                      Math.max(
                                        ...analytics.topKeywords.map(
                                          (k) => k.count
                                        )
                                      )) *
                                      0.4
                                )}em`,
                              }}
                            >
                              {keyword.keyword} ({keyword.count})
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Impactful Contributions */}
                    {analytics.impactfulContributions.length > 0 && (
                      <div className="impactful-contributions">
                        <div className="analytics-header">
                          <StarIcon size={16} />
                          <span>Impactful Contributions</span>
                        </div>
                        <div className="impact-list">
                          {analytics.impactfulContributions.map(
                            (impact, index) => (
                              <div key={index} className="impact-item">
                                <div className="impact-header">
                                  <div className="impact-meta">
                                    <span className="impact-type badge badge-accent">
                                      {impact.impact}
                                    </span>
                                    <span className="badge badge-secondary">
                                      {impact.repository}
                                    </span>
                                    <span className="badge badge-primary">
                                      {impact.version}
                                    </span>
                                  </div>
                                  <div className="impact-date">
                                    <ClockIcon size={12} />
                                    {impact.date}
                                  </div>
                                </div>
                                <div className="impact-content">
                                  <div className="impact-contributor">
                                    by @{impact.contributor}
                                  </div>
                                  <p>{impact.content}</p>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            <div className="changelog-list">
              {changelogs.map((changelog, index) => (
                <div key={index} className="changelog-item">
                  <div className="changelog-header">
                    <div className="changelog-meta">
                      <span className="badge badge-secondary">
                        {formatRepositoryName(
                          changelog.repository.gitUrl ||
                            changelog.repository.githubRepoUrl ||
                            ''
                        )}
                      </span>
                      <span className="badge badge-primary">
                        {changelog.version}
                      </span>
                    </div>
                    <div className="changelog-date">
                      <ClockIcon size={14} />
                      {formatDate(changelog.createdOn)}
                    </div>
                  </div>
                  <p className="changelog-content">{changelog.content}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
