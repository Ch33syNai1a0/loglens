# loglens

> AI-powered log analyzer — point it at a log file, get an instant error report with root cause analysis.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-16+-green.svg)](https://nodejs.org/)
[![Status](https://img.shields.io/badge/status-active-brightgreen.svg)](https://github.com/Ch33syNai1a0/loglens)

---

## What is loglens?

Drowning in logs? **loglens** reads your log file, does a quick pre-scan for errors and
warnings, then sends a structured prompt to an LLM for deep analysis. You get back a
5-section report: summary, top errors, patterns, root cause, and recommendations.

```
$ loglens ./server.log

[loglens] Reading ./server.log...
[loglens] Total lines: 12483 | Analyzing: 2000 lines
[loglens] Pre-scan: 47 error(s), 12 warning(s)
[loglens] Generating AI analysis...

============================================================
  LOGLENS ANALYSIS REPORT
============================================================

1. Summary
   The server experienced a cascade of database connection failures
   starting at 14:32, causing 47 timeout errors over 15 minutes before
   auto-recovery at 14:47.

2. Top Errors
   - "ConnectionError: unable to reach database at 10.0.1.5:5432" (32x)
   - "TimeoutError: request exceeded 30s limit" (11x)
   - "NullPointerException in UserService.getProfile" (4x)

3. Patterns
   - Errors cluster between 14:32-14:47, suggesting a single incident
   - Database errors correlate with spike in response times (avg 2.3s -> 28s)
   - All services recovered simultaneously at 14:47

4. Root Cause
   Likely a brief network partition between the app server and
   database host (10.0.1.5). The auto-recovery timing matches typical
   TCP keepalive timeout windows.

5. Recommendations
   - Add circuit breaker pattern for database connections
   - Increase connection pool timeout from 30s to 60s
   - Set up alerting for connection error rate > 5/min
============================================================
```

## Quick Start

```bash
# 1. Install globally
npm install -g .

# 2. Set your OpenAI API key
setx OPENAI_API_KEY "sk-your-key-here"

# 3. Analyze a log file
loglens ./app.log
```

## Features

- **One-command Analysis** — point at any log file, get a full report
- **Pre-scan Statistics** — instant error/warning counts before AI analysis
- **Structured Report** — consistent 5-section output: summary, errors, patterns, root cause, recommendations
- **Large File Handling** — automatically samples and truncates large logs
- **Errors-only Mode** — focus the AI on just error lines for faster, sharper analysis
- **Save Reports** — export analysis to file for documentation or team sharing

## Installation

```bash
git clone https://github.com/Ch33syNai1a0/loglens.git
cd loglens
npm install -g .
```

### Requirements

- Node.js 16 or higher
- OpenAI API key

## Usage

```bash
# Basic analysis
loglens ./app.log

# Analyze only last 200 lines
loglens ./app.log --lines 200

# Focus only on errors
loglens ./app.log --errors

# Save report to file
loglens ./app.log --output report.md

# Use a specific model
setx LOGLENS_MODEL "gpt-4o"
loglens ./app.log
```

## Configuration

| Variable | Description | Default |
|---|---|---|
| `OPENAI_API_KEY` | OpenAI API key | Required |
| `OPENAI_API_BASE` | API base URL | `https://api.openai.com/v1` |
| `LOGLENS_MODEL` | Model for analysis | `gpt-4o-mini` |

## How It Works

1. **Read**: loads the log file, optionally limiting to last N lines
2. **Pre-scan**: counts error/warning keywords (error, fail, exception, timeout, etc.)
3. **Sample**: selects up to 2000 representative lines (or error-only if `--errors` flag)
4. **Analyze**: sends structured prompt with log sample + pre-scan stats to LLM
5. **Report**: outputs 5-section DevOps-oriented analysis

## Project Structure

```
loglens/
    src/
        cli.js          # Main CLI with file reading, pre-scan, and LLM pipeline
    package.json         # Node.js config
    README.md
    LICENSE
```

## License

MIT — see [LICENSE](LICENSE).
