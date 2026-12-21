/**
 * FE-PROP-005 media manager against the backend image actions
 * (pakpropai@0dc22d9 upload-images/, images/reorder/, images/{id}/).
 */
import { File as NodeBufferFile } from "node:buffer";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { checkPhotoFiles, ListingDetailPage, MAX_PHOTO_BYTES, type ListingDetail, type ListingImage } from "@/features/listings";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
});

const ID = "f16837f3-bc6c-475d-84a7-755b4c584067";
const img = (n: number, alt = ""): ListingImage => ({
  id: `00000000-0000-0000-0000-00000000000${n}`, url: `http://media.test/${n}.jpg`, thumbnail_url: `http://media.test/${n}_t.jpg`,
  caption: "", alt_text: alt, order: n - 1,
});
const DETAIL = {
  id: ID, ref_no: "RT-1", title: "10 marla house", city: "Lahore", location: "DHA", size_value: "10.00", size_unit: "marla",
  size_m2: "252.9", price: 1, currency: "PKR", purpose: "sale", bedrooms: null, bathrooms: null, category: "residential",
  subtype: null, ai_score: null, primary_image: null, status: "draft", created_at: "2026-11-30T10:00:00Z", description: "",
  legal_status: "unverified", images: [img(1, "Front of the house"), img(2), img(3)],
} as unknown as ListingDetail;

// Node's File: the test FormData (undici, via jest-fixed-jsdom) stringifies jsdom's File.
const NodeFile = NodeBufferFile as unknown as typeof File;
const file = (name: string, type = "image/jpeg", size = 1000) => {
  const f = new NodeFile(["x"], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};

function setup(detail: ListingDetail = DETAIL) {
  let current = detail;
  server.use(
    http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json(current)),
    http.get(apiUrl(`/properties/${ID}/transitions/`), () => HttpResponse.json({ status: "draft", allowed: ["published"], history: [] })),
  );
  renderWithProviders(
    <ToastProvider>
      <ListingDetailPage orgId={TEST_ORG_ID} listingId={ID} />
    </ToastProvider>,
    { session: makeSession({ account: "developer", role: "owner" }), orgId: TEST_ORG_ID },
  );
  return { set: (d: ListingDetail) => (current = d) };
}

async function openPhotos() {
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Photos/ }));
  return screen.findByRole("list", { name: "Photos, in the order clients see them" });
}

const order = (list: HTMLElement) => within(list).getAllByRole("listitem").map((li) => li.querySelector("img")!.getAttribute("src"));

describe("checkPhotoFiles", () => {
  it("rejects wrong types and big files, and keeps within the 20-photo limit", () => {
    const r = checkPhotoFiles([file("a.jpg"), file("b.gif", "image/gif"), file("c.png", "image/png", MAX_PHOTO_BYTES + 1), file("d.webp", "image/webp")], 19);
    expect(r.ok.map((f) => f.name)).toEqual(["a.jpg"]);
    expect(r.problems).toEqual([{ name: "b.gif", reason: "type" }, { name: "c.png", reason: "size" }]);
    expect(r.overLimit).toBe(1);
  });
});

describe("Photos tab", () => {
  it("shows photos in order with the cover first and missing descriptions flagged; no axe violations", async () => {
    setup();
    expect(await screen.findByRole("tab", { name: "Photos (3)" })).toBeInTheDocument();
    const list = await openPhotos();
    expect(order(list)).toEqual(["http://media.test/1_t.jpg", "http://media.test/2_t.jpg", "http://media.test/3_t.jpg"]);
    expect(within(list).getAllByRole("listitem")[0]).toHaveTextContent("Cover");
    expect(within(list).getByRole("img", { name: "Front of the house" })).toBeInTheDocument();
    expect(within(list).getAllByText("No description")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Move photo 1 earlier" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move photo 3 later" })).toBeDisabled();
    expect(await axe(document.querySelector("main") ?? document.body.firstElementChild!)).toHaveNoViolations();
  });

  it("uploads valid files as multipart 'images', reports the rest", async () => {
    const { set } = setup();
    let sent: string[] = [];
    server.use(
      http.post(apiUrl(`/properties/${ID}/upload-images/`), async ({ request }) => {
        sent = (await request.formData()).getAll("images").map((f) => (typeof f === "string" ? f : f.name));
        set({ ...DETAIL, images: [...DETAIL.images, img(4)] });
        return HttpResponse.json([img(4)], { status: 201 });
      }),
    );
    const list = await openPhotos();
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(input).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
    fireEvent.change(input, { target: { files: [file("kitchen.jpg"), file("plan.pdf", "application/pdf")] } });
    expect(await screen.findByText("1 photo added")).toBeInTheDocument();
    expect(sent).toEqual(["kitchen.jpg"]);
    expect(screen.getByText("plan.pdf: use JPEG, PNG or WebP.")).toBeInTheDocument();
    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(4));
  });

  it("shows the server's per-file reasons (400 images[i])", async () => {
    setup();
    server.use(
      http.post(apiUrl(`/properties/${ID}/upload-images/`), () =>
        // Real envelope (seen live): DRF body + error_info.fields from the exception handler.
        apiError(400, "validation_error", "Invalid input.", { "images[1]": ["File content does not match its image type."] }),
      ),
    );
    await openPhotos();
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file("a.jpg"), file("b.jpg")] } });
    expect(await screen.findByText("#2: File content does not match its image type.")).toBeInTheDocument();
  });

  it("move later: reorders at once and sends every id in the new order", async () => {
    setup();
    let ids: string[] = [];
    server.use(
      http.post(apiUrl(`/properties/${ID}/images/reorder/`), async ({ request }) => {
        ids = ((await request.json()) as { ids: string[] }).ids;
        return HttpResponse.json([img(2), img(1), img(3)].map((x, order) => ({ ...x, order })));
      }),
    );
    const list = await openPhotos();
    fireEvent.click(screen.getByRole("button", { name: "Move photo 1 later" }));
    await waitFor(() => expect(order(list)[0]).toBe("http://media.test/2_t.jpg"));
    await waitFor(() => expect(ids).toEqual([img(2).id, img(1).id, img(3).id]));
    expect(within(list).getAllByRole("listitem")[0]).toHaveTextContent("Cover");
  });

  it("a failed reorder puts the photos back and says so", async () => {
    setup();
    server.use(http.post(apiUrl(`/properties/${ID}/images/reorder/`), () => apiError(400, "validation_error", "bad", { ids: ["Give every image id of this listing exactly once."] })));
    const list = await openPhotos();
    fireEvent.click(screen.getByRole("button", { name: "Move photo 2 earlier" }));
    expect(await screen.findByText("Couldn't save the new order")).toBeInTheDocument();
    await waitFor(() => expect(order(list)[0]).toBe("http://media.test/1_t.jpg"));
  });

  it("describes a photo (PATCH alt_text)", async () => {
    setup();
    let body: unknown = null;
    server.use(
      http.patch(apiUrl(`/properties/${ID}/images/${img(2).id}/`), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...img(2), alt_text: "Kitchen" });
      }),
    );
    const list = await openPhotos();
    fireEvent.click(screen.getByRole("button", { name: "Describe photo 2" }));
    const dialog = await screen.findByRole("dialog", { name: "Describe this photo" });
    fireEvent.change(within(dialog).getByLabelText("Description"), { target: { value: " Kitchen " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(body).toEqual({ alt_text: "Kitchen" });
    expect(within(list).getByRole("img", { name: "Kitchen" })).toBeInTheDocument();
  });

  it("deleting the cover warns first, then removes it", async () => {
    const { set } = setup();
    const hit = jest.fn();
    server.use(http.delete(apiUrl(`/properties/${ID}/images/${img(1).id}/`), () => {
      hit();
      set({ ...DETAIL, images: [img(2), img(3)] });
      return new HttpResponse(null, { status: 204 });
    }));
    const list = await openPhotos();
    fireEvent.click(screen.getByRole("button", { name: "Delete photo 1" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete this photo?" });
    expect(dialog).toHaveTextContent("This is the cover photo. The next photo becomes the cover.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete photo" }));
    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(2));
    expect(hit).toHaveBeenCalledTimes(1);
  });

  it("no Photos tab for people who can't manage the listing", async () => {
    const asked = jest.fn();
    server.use(
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json(DETAIL)),
      http.get(apiUrl(`/properties/${ID}/transitions/`), () => { asked(); return apiError(403, "permission_denied", "No."); }),
    );
    renderWithProviders(<ToastProvider><ListingDetailPage orgId={TEST_ORG_ID} listingId={ID} /></ToastProvider>, {
      session: makeSession({ account: "developer", role: "owner" }), orgId: TEST_ORG_ID,
    });
    await screen.findByRole("heading", { level: 1 });
    await waitFor(() => expect(asked).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("tab", { name: "Overview" })).toBeInTheDocument());
    expect(screen.queryByRole("tab", { name: /Photos/ })).not.toBeInTheDocument();
  });
});
