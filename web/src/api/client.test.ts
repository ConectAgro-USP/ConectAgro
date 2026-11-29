import { fakeApi, offline, type Reply } from "../test/fakeApi";
import { jsonResponse } from "../test/helpers";
import { apiFetch, errorMessage } from "./client";

interface Call {
  route: string;
  reply: Reply;
  message: string;
}

const REGISTER = "POST /auth/register";
const ME = "PATCH /profiles/me";
const FARMER = "POST /profiles/farmer";
const BUYER = "POST /profiles/buyer";
const BY_CNPJ = "GET /apartments?cnpj=123";
const BY_NAME = "GET /apartments?name=Vi";
const PRODUCTS = "POST /products";
const PRODUCT = "PATCH /products/produto-1";
const PURCHASES = "POST /purchases";
const REVIEW = "POST /purchases/compra-1/farmers/agricultor-1/reviews";
const NULL_CHARACTER = "O texto tem um caractere inválido";
const EXPIRED = "Não é possível cadastrar produto vencido";
const OUT_OF_DATE = "Atualização faz com que o produto esteja fora da validade";
const PAST = "A data prevista de entrega não pode estar no passado";

// o 422 como o servidor manda, o texto de um campo do corpo ou o loc inteiro
function invalid(
  route: string,
  field: string | (string | number)[],
  message: string,
  msg = "Valor inválido",
): Call {
  const loc = typeof field === "string" ? ["body", field] : field;
  return { route, reply: jsonResponse({ detail: [{ loc, msg }] }, 422), message };
}

// cada campo que a tela conhece, e os desvios por caminho, loc e frase
const knownFields: Call[] = [
  invalid(REGISTER, "email", "Informe um e-mail válido"),
  invalid(REGISTER, "password", "A senha precisa ter de 8 a 128 caracteres"),
  invalid(ME, "name", "Informe seu nome completo, com 2 a 100 caracteres", NULL_CHARACTER),
  invalid(FARMER, "cpf", "CPF inválido", "Não é um CPF válido"),
  invalid(FARMER, "cellphone", "Celular inválido. Informe o DDD e o número"),
  invalid(FARMER, "homephone", "Telefone fixo inválido. Informe o DDD e o número"),
  invalid(FARMER, "farm_name", "Informe o nome do sítio ou da horta, com 2 a 150 caracteres"),
  invalid(FARMER, "zip_code", "CEP inválido"),
  invalid("POST /profiles/apartment", "building_cnpj", "CNPJ inválido"),
  invalid(BY_CNPJ, ["query", "cnpj"], "CNPJ inválido"),
  invalid(BY_NAME, ["query", "name"], "Informe o nome do prédio, com até 150 caracteres"),
  invalid(BUYER, "block", "O bloco pode ter até 10 caracteres"),
  invalid(BUYER, "unit", "Informe o número do apartamento, com até 10 caracteres"),
  invalid(PRODUCTS, "name", "Informe o nome do produto, com até 100 caracteres"),
  invalid(PRODUCT, "unit", "Escolha por qual unidade o produto é vendido"),
  invalid(PRODUCTS, "price", "O preço deve ser não negativo e ter até 2 casas decimais"),
  invalid(PRODUCTS, "picture_url", "Informe uma URL de imagem válida"),
  invalid(PRODUCTS, "expiration_date", "Informe uma data de validade válida"),
  invalid(PRODUCTS, "expiration_date", EXPIRED, EXPIRED),
  invalid(PRODUCT, "expiration_date", OUT_OF_DATE, OUT_OF_DATE),
  invalid(
    PURCHASES,
    ["body", "items", 0, "quantity"],
    "A quantidade deve ser um número não negativo",
  ),
  invalid(PURCHASES, "expected_delivery_date", "Informe uma data de entrega válida"),
  invalid(PURCHASES, "expected_delivery_date", PAST, PAST),
  invalid(PURCHASES, "items", "Algo deu errado. Tente novamente", "Envie ao menos 1 item"),
  invalid(REVIEW, "rating", "Escolha uma nota de 1 a 5 estrelas"),
  invalid(REVIEW, "comment", "O comentário pode ter até 500 caracteres"),
  invalid(REVIEW, "comment", NULL_CHARACTER, NULL_CHARACTER),
];

const failures = [
  {
    label: "text detail",
    calls: [
      {
        route: "GET /products/produto-1",
        reply: jsonResponse({ detail: "Produto não encontrado" }, 404),
        message: "Produto não encontrado",
      },
    ],
  },
  { label: "known field", calls: knownFields },
  {
    label: "network failure",
    calls: [
      {
        route: "GET /profiles/me",
        reply: offline(),
        message: "Não foi possível falar com o servidor. Tente novamente",
      },
    ],
  },
];

// a chave do fakeApi não leva a query
function keyOf(route: string): string {
  const [method, path] = route.split(" ");
  return `${method} /api${path.split("?")[0]}`;
}

describe("apiFetch", () => {
  it.each(failures)("turns the API error into a message ($label)", async ({ calls }) => {
    const routes: Record<string, Reply[]> = {};
    for (const { route, reply } of calls) {
      (routes[keyOf(route)] ??= []).push(reply);
    }
    fakeApi(routes);

    const shown: string[] = [];
    for (const { route } of calls) {
      const [method, path] = route.split(" ");
      shown.push(await apiFetch<string>(path, { method }).catch(errorMessage));
    }

    expect(shown).toEqual(calls.map((call) => call.message));
  });
});
