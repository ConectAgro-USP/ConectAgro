import { screen, within } from "@testing-library/react";
import { findCard as findFarmer, maria, pageOf as farmersPage, renderFarmers } from "../test/farmers";
import { pageResponse } from "../test/helpers";
import {
  findCard as findPurchase,
  mariaPart,
  osvaldoPart,
  pageOf as purchasesPage,
  purchase,
  renderPurchases,
} from "../test/purchases";
import { findCard as findResident, renderResidents, tita } from "../test/residents";
import { fromMaria, lastDelivery, mine, renderReviews } from "../test/reviews";

const PHOTO = "https://example.com/pessoa.jpg";
const OTHER_PHOTO = "https://example.com/outra.jpg";

function sources(card: HTMLElement): (string | null)[] {
  return [...card.querySelectorAll("img")].map((image) => image.getAttribute("src"));
}

describe("fotos das pessoas nas listas", () => {
  it("farmer card shows the farmer photo", async () => {
    renderFarmers(farmersPage([{ ...maria, picture_url: PHOTO }]));

    const card = await findFarmer("Maria S.");

    expect(sources(card)).toEqual([PHOTO]);
  });

  it("resident card shows the resident photo", async () => {
    renderResidents(pageResponse([{ ...tita, user: { ...tita.user, picture_url: PHOTO } }]));

    const card = await findResident("Tita Russell");

    expect(sources(card)).toEqual([PHOTO]);
  });

  it("purchase history shows farmer photos", async () => {
    const parts = [
      { ...osvaldoPart, farmer_picture_url: PHOTO },
      { ...mariaPart, farmer_picture_url: OTHER_PHOTO },
    ];
    renderPurchases(purchasesPage({ ...purchase, purchase_parts: parts }));

    const card = await findPurchase("Osvaldo S. e Maria F.");

    expect(sources(card)).toEqual([PHOTO, OTHER_PHOTO]);
  });

  it("purchase history keeps the initial of a farmer without photo", async () => {
    const parts = [{ ...osvaldoPart, farmer_picture_url: PHOTO }, mariaPart];
    renderPurchases(purchasesPage({ ...purchase, purchase_parts: parts }));

    const card = await findPurchase("Osvaldo S. e Maria F.");

    expect(sources(card)).toEqual([PHOTO]);
    expect(card.querySelectorAll('[aria-hidden="true"] > span')).toHaveLength(1);
  });

  it("pending review card shows the farmer photo", async () => {
    const withPhoto = { ...lastDelivery, farmer_picture_url: PHOTO };
    renderReviews("/avaliar", [withPhoto, fromMaria], []);

    const [osvaldo, maria] = within(
      await screen.findByRole("list", { name: "Avaliações pendentes" }),
    ).getAllByRole("listitem");

    expect(sources(osvaldo)).toEqual([PHOTO]);
    expect(sources(maria)).toEqual([]);
  });

  it("authored review card shows the farmer photo", async () => {
    renderReviews("/avaliar", [], [{ ...mine, farmer_picture_url: PHOTO }]);

    const [review] = within(await screen.findByRole("list", { name: "Suas avaliações" })).getAllByRole(
      "listitem",
    );

    expect(sources(review)).toEqual([PHOTO]);
  });
});
