import { shrinkPicture, type PictureTools } from "./shrinkPicture";

const LIMIT = 307_200;

// cada encode devolve o próximo tamanho da lista, como faria o canvas
function fakeTools(width: number, height: number, sizes: number[]) {
  const image = {} as CanvasImageSource;
  const encode = vi.fn<PictureTools["encode"]>(
    async () => new Blob([new Uint8Array(sizes.shift() ?? 1)]),
  );
  const decode = vi.fn<PictureTools["decode"]>(async () => ({
    image,
    width,
    height,
    close: vi.fn(),
  }));
  return { tools: { decode, encode }, encode };
}

describe("shrinkPicture", () => {
  it("stops at the first small picture", async () => {
    const { tools, encode } = fakeTools(4000, 3000, [LIMIT + 1, LIMIT, LIMIT - 1, 1_000]);

    const picture = await shrinkPicture(new Blob(["foto"]), tools);

    expect(picture.size).toBe(LIMIT - 1);
    expect(encode).toHaveBeenCalledTimes(3);
  });

  it("never enlarges the picture", async () => {
    const { tools, encode } = fakeTools(600, 400, [1_000]);

    await shrinkPicture(new Blob(["foto"]), tools);

    const [, width, height] = encode.mock.calls[0];
    expect([width, height]).toEqual([600, 400]);
  });
});
