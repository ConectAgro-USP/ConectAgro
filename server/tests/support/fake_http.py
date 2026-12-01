import httpx


def fake_client(response, **client_options) -> tuple[httpx.Client, list[httpx.Request]]:
    requests: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        if isinstance(response, Exception):
            raise response
        if callable(response):
            return response(request)
        return response

    # sem timeout no cliente, só o timeout do conector faz o teste passar
    client = httpx.Client(transport=httpx.MockTransport(handler), timeout=None, **client_options)
    return client, requests
