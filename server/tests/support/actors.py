from dataclasses import dataclass

import httpx
from fastapi.testclient import TestClient


@dataclass
class Actor:
    name: str
    email: str | None
    password: str | None
    client: TestClient

    def get(self, url: str, **kwargs) -> httpx.Response:
        return self.client.get(url, **kwargs)

    def post(self, url: str, **kwargs) -> httpx.Response:
        return self.client.post(url, **kwargs)

    def patch(self, url: str, **kwargs) -> httpx.Response:
        return self.client.patch(url, **kwargs)

    def delete(self, url: str, **kwargs) -> httpx.Response:
        return self.client.delete(url, **kwargs)

    def profile(self) -> dict:
        response = self.get("/api/profiles/me")
        assert response.status_code == 200, response.text
        return response.json()
