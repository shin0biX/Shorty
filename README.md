# Shorty

A modern URL shortener service with password protection, analytics, and rate limiting built with FastAPI and React.

## Features

- **URL Shortening**: Convert long URLs to shareable short links
- **Custom Aliases**: Choose your own short code or let the system generate one
- **Password Protection**: Secure sensitive links with password authentication
- **Analytics Dashboard**: Track clicks, geographic location, devices, browsers, and operating systems
- **Rate Limiting**: Prevent abuse with IP-based request limiting
- **Background Processing**: Efficient analytics collection without blocking requests
- **Redis Caching**: Fast URL lookups with automatic fallback to database
- **Duplicate Detection**: Reuse existing short links for the same URL when appropriate
- **Responsive Design**: Works on mobile and desktop devices

## Technology Stack

### Backend
- **Framework**: FastAPI (modern, fast web framework for Python)
- **Language**: Python 3.9+
- **Database**: SQLAlchemy ORM with SQLite
- **Caching**: Redis (with socket timeout handling for resilience)
- **Analytics**: 
  - `user-agents` library for device/browser/OS detection
  - `ip-api.com` for geographic location (with fallback handling)
- **Security**: 
  - SHA-256 hashing for password protection
  - Rate limiting to prevent abuse
  - Input validation with Pydantic models
- **API Design**: RESTful endpoints with proper HTTP status codes

### Frontend
- **Framework**: React 18
- **Build Tool**: Vite (fast development server and build tool)
- **Styling**: CSS (with potential for extension)
- **State Management**: React hooks and context
- **Routing**: Client-side routing for different views

### DevOps & Infrastructure
- **Dependency Management**: `requirements.txt` (Python) and `package.json` (Node.js)
- **Environment Agnostic**: Works with local development and production deployment
- **Database Migration**: Automatic table creation on startup
- **Background Tasks**: FastAPI BackgroundTasks for non-blocking operations

## API Endpoints

### Link Management
- `POST /shorten-link` - Create a new shortened URL
  - Parameters: `original_link` (required), `alias` (optional), `password` (optional)
  - Returns: Short URL
- `GET /{short_code}` - Redirect to original URL (with password check if needed)
- `POST /unlock/{short_code}` - Unlock password-protected link
  - Parameters: `password`
  - Returns: Original URL

### Analytics
- `GET /analytics/{short_code}` - Get analytics for a specific link
  - Returns: Click count, OS distribution, browser stats, device types, geographic data

## Installation & Setup

### Prerequisites
- Python 3.9+
- Node.js 16+ (for frontend)
- Redis server (local or remote)
- SQLite (included with Python)

### Backend Setup
```bash
# Clone the repository
git clone https://github.com/shin0biX/Shorty.git
cd Shorty

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the server
uvicorn main:app --reload
```

### Frontend Setup
```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev

# For production build
npm run build
```

### Environment Configuration
The application uses sensible defaults but can be configured via environment variables:
- Redis connection settings (host, port, database)
- CORS origins
- Rate limiting thresholds
- Cache expiration times

## How It Works

### URL Shortening Process
1. User submits a long URL (optional: custom alias, password)
2. System checks if URL already exists (for efficiency when no alias/password specified)
3. If new URL or custom alias/password provided:
   - Validates input
   - Hashes password (if provided) using SHA-256
   - Creates database record
   - Generates short code (custom alias or base62-encoded ID)
4. Returns short URL for sharing

### Redirection Process
1. Request received for short code
2. Check Redis cache for fast lookup
3. If cached and not protected: redirect immediately
4. If cached as protected: show unlock page
5. If not in cache: query database
6. If password required: show unlock page
7. If valid: redirect and track analytics (in background)
8. Update cache for future requests

### Analytics Collection
- Click tracking via Redis hash increments
- Geographic location via ip-api.com (with timeout handling)
- Device/browser/OS detection via user-agents library
- All analytics processed in background tasks to avoid blocking responses

## Security Features

### Password Protection
- Passwords are hashed using SHA-256 before storage
- No plaintext passwords ever stored or transmitted
- Unlock endpoint validates hash without exposing original password

### Rate Limiting
- IP-based request limiting (5 requests per minute by default)
- Prevents brute-force attacks on password-protected links
- Mitigates abuse of the shortening service

### Input Validation
- Pydantic models validate all incoming data
- URL validation ensures only valid HTTP/HTTPS links are accepted
- Alias validation prevents problematic characters
- SQL injection protection via SQLAlchemy ORM

### Resilience
- Redis socket timeouts prevent hanging when Redis is unavailable
- Graceful fallbacks to database when cache is missing
- Error handling for external service failures (ip-api.com)
- Database connection pooling for efficient resource use

## Project Structure

```
Shorty/
├── main.py                 # FastAPI application entry point
├── models.py               # SQLAlchemy data models
├── database.py             # Database setup and session management
├── requirements.txt        # Python dependencies
├── routes/
│   └── routes.py           # API route handlers (shorten, redirect, unlock, analytics)
├── frontend/
│   ├── src/                # React source code
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Page components
│   │   ├── App.jsx         # Main application component
│   │   └── main.jsx        # React entry point
│   ├── public/             # Static assets
│   ├── package.json        # Node.js dependencies and scripts
│   └── vite.config.js      # Vite configuration
└── .gitignore              # Git ignore rules
```

## Design Decisions

### Why FastAPI?
- Automatic API documentation (OpenAPI/Swagger)
- Built-in data validation with Pydantic
- High performance (async capabilities)
- Excellent developer experience
- Modern Python features (type hints, async/await)

### Why Redis for Caching?
- Sub-millisecond lookup times for URL redirection
- Automatic expiration prevents stale cache
- Atomic operations for click counting
- Separation of concerns (cache vs persistent storage)

### Why Base62 Encoding?
- URL-safe characters (no special symbols needing encoding)
- Compact representation (62 possibilities per character vs 10 for decimal)
- Human-readable and easily shareable
- Standard approach in URL shorteners

### Why Background Tasks for Analytics?
- Non-blocking request processing
- Analytics collection doesn't affect user experience
- Failed analytics don't break core functionality
- Efficient resource utilization

## Limitations & Future Improvements

### Current Limitations
- Single instance deployment (no built-in clustering)
- Analytics dependent on external ip-api.com service
- No user accounts or link management dashboard
- Limited customization options for short domains
- No API key authentication for programmatic access

### Planned Enhancements
- User authentication and personal link dashboards
- Custom domain support
- Enhanced analytics (referrers, time-based trends)
- API key system for programmatic access
- Docker containerization for easy deployment
- Kubernetes deployment manifests
- GraphQL API alternative to REST
- Improved frontend UI/UX with component library
- Export analytics data (CSV/JSON)
- Link expiration features
- QR code generation for short links

## Contributing

Shorty is open to contributions! If you'd like to improve this project:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Commit your changes (`git commit -m 'Add some amazing-feature'`)
5. Push to the branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

Please ensure your contributions align with the project's coding standards and include appropriate tests.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Inspired by various URL shortening services
- Built with the excellent FastAPI framework
- Utilizes React and Vite for modern frontend development
- Thanks to the open-source community for the dependencies that make this possible