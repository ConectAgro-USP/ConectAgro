# resposta real da BrasilAPI em 2026-10-12
PAULISTA = {
    "cep": "01310200",
    "state": "SP",
    "city": "São Paulo",
    "neighborhood": "Bela Vista",
    "street": "Avenida Paulista",
    "service": "open-cep",
    "ibge": {"city": "3550308", "state": "35"},
    "timezoneName": "America/Sao_Paulo",
    "location": {
        "type": "Point",
        "coordinates": {"longitude": "-46.63611", "latitude": "-23.5475"},
    },
}
# resposta real em 2026-10-13 ao CEP geral da cidade, só os campos lidos
ACRELANDIA = {
    "cep": "69945000",
    "state": "AC",
    "city": "Acrelândia",
    "neighborhood": None,
    "street": None,
    "location": {"coordinates": {"longitude": "-67.055", "latitude": "-10.07387"}},
}
NOT_FOUND = {"name": "CepPromiseError", "type": "service_error"}
