FROM mcr.microsoft.com/devcontainers/javascript-node:24-bookworm

# Playwright browser for e2e tests and visual QA.
# Keep PLAYWRIGHT_VERSION in sync with the @playwright/test version resolved in
# frontend/yarn.lock; a mismatch makes Playwright look for a browser build that
# is not installed. After bumping, rebuild with `docker compose build`.
ARG PLAYWRIGHT_VERSION=1.59.1
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

RUN npx -y playwright@${PLAYWRIGHT_VERSION} install --with-deps --only-shell chromium \
    && chmod -R a+rx ${PLAYWRIGHT_BROWSERS_PATH} \
    && rm -rf /var/lib/apt/lists/* /root/.npm
