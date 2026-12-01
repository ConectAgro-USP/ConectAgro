import os

os.environ.update(
    APP_FLAVOR="dev",
    DATABASE_URL="sqlite://",
    SESSION_SECRET_KEY="test-session-secret-with-32-chars!",
    JWT_SECRET_KEY="test-jwt-secret-with-at-least-32-chars",
    ACCESS_TOKEN_EXPIRE_MINUTES="60",
    FRONTEND_URL="http://localhost:5173",
)
