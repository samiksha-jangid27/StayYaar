# Open House: the discovery interface

StayYaar is a portfolio engineering project. This iteration redesigns the website homepage, search and stay-detail pages around the same working Express API. Local sample accounts and inventory make the flows reproducible without hosting accounts or paid services. The native Expo client is unchanged by this visual iteration.

## Visual direction

Warm paper, cobalt, sage and soft yellow form an architectural editorial style. Bricolage Grotesque handles the large headings, Instrument Serif adds a contrasting voice, and DM Sans carries the interface. The homepage introduces a miniature room, city chapters and a transparency story. Search prioritises scannable photos and a filter rail; details place costs and household facts beside property photos.

The 3D room and its SVG alternatives are original procedural artwork, built from primitives, rounded boxes and an extruded wall with an arched window. There are no downloaded models, texture packs, HDR environments or paid scene assets. Existing listing photos remain labelled sample/owner-provided images.

## Connected interactions

| Interface       | Behaviour and data source                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| Homepage search | Sends location and budget to `/explore` URL filters                                                        |
| Room choice     | Changes the concept to private/shared and links to the corresponding validated `type` filter               |
| Featured stays  | Reads `/api/listings?limit=3`; cards use the returned prices, household fields and photos                  |
| Discovery       | Uses the existing listing API for combined filters, sorting, totals and pagination                         |
| Grid/list views | Change presentation locally without another search request                                                 |
| Filter chips    | Remove URL parameters and restore the persistent form from that URL                                        |
| Details         | Reads `/api/listings/:id`; keyed by listing ID so gallery/form state cannot carry into another stay        |
| Costs           | Uses shared domain functions: rent + maintenance monthly; first month + deposit + one-time fees at move-in |
| Saved stays     | Uses the shared optimistic favourite flow and persists through the API                                     |
| Comparison      | Uses the existing shortlist and fetches the actual selected stay details                                   |
| Enquiries       | Uses authenticated creation and the existing owner/seeker status workflow                                  |

Unknown/metered utility costs remain outside known totals. The scene illustrates a private/shared room concept; it is **not a measured floor plan, furnishing promise, property scan or identity verification**. Actual bedroom occupancy and household totals are displayed separately from the illustration.

## 3D lifecycle and motion

The room uses a dynamically imported Three.js module, loaded when the scene approaches the viewport. Search does not mount a scene or load its renderer chunks on a cold visit. A lightweight SVG is present before loading, and remains usable on failure or Save-Data connections. Users can explicitly switch to illustration mode and restore 3D.

Pointer dragging and keyboard-accessible buttons rotate the room. Day/evening controls update real scene lighting; a pause control stops ambient motion. `prefers-reduced-motion` disables ambient motion and interpolation, and suppresses CSS entrance/reveal animation. Vertical touch scrolling remains available over the canvas.

Rendering is capped at approximately 30 frames per second and pixel ratio 1.5. Still scenes render on demand; off-screen scenes and hidden documents stop scheduling work. Cleanup releases animation frames, observers, event listeners, shadow targets, geometries, materials and the renderer/context. Context loss and initialisation failure also clean up before falling back.

The large heading stays visible during its entrance movement. Lower sections reveal as they enter the viewport and reveal immediately when keyboard focus enters them. Loading cards reserve photo/content space, and the server-rendered discovery fallback preserves the main page composition. The enquiry sidebar measures its own height so a tall signed-in form can scroll fully into reach on short desktop windows.

## Executed validation

- Production Next build, web lint and formatting checks passed locally.
- The automated local suite passed **63 tests**, with three service-dependent PostgreSQL/Redis skips. Three new tests use real Three.js geometry/materials with a stub GPU/browser scheduler to check idle/off-screen behaviour, deterministic disposal, context loss and initialisation failure. They do not claim to render pixels in CI.
- Browser verification used an isolated in-memory API with the actual application routes and explicitly labelled sample inventory. WebGL rendered successfully, with working day/evening lighting, room choices, rotation, pause and illustration/restoration controls.
- Combined city/amenity/budget filters, empty results, removable chips, pagination and browser history restoration worked. Debounced input retained focus, and only one filter form existed.
- Saved stays persisted after sign-in and page navigation. A sample enquiry reached the owner inbox and its accepted state was read back through the API.
- Both monthly and move-in totals matched the shared domain calculations; variable utilities stayed outside those totals.
- Homepage, search, expanded filters and stay details had document width equal to viewport width at 320px and 390px.
- No console errors or warnings were observed during the final browser walkthrough. Viewport tests are browser checks, not physical-device or native-app acceptance tests.

The gallery also supports previous/next buttons, thumbnails and Left/Right keys on its focusable photo region. Two existing sample photo URLs were added only to the disposable preview inventory for this check; repository seed data and real user data were not changed.

## Read the implementation

Start with [the homepage](../web/src/app/page.js), [search state and results](../web/src/app/explore/search.js), and [detail interactions](../web/src/app/stays/%5Bid%5D/stay-detail.js). Then read [the room controller](../web/src/components/room/room-viewer.js), [scene construction and disposal](../web/src/components/room/scene.mjs), and [lifecycle tests](../web/test/room.test.mjs).

Useful interview discussions include why 3D is optional, how URL state and debounce coexist without replacing focused inputs, why unknown utilities cannot be included in a price total, and how a two-sided enquiry differs from a booking. Hosted performance numbers, million-user capacity and business verification are not inferred from a local demo.

## Screens

[Homepage](images/redesign-home-desktop.jpg) · [Search](images/redesign-search-desktop.jpg) · [Stay details](images/redesign-stay-desktop.jpg) · [Phone homepage](images/redesign-home-phone.jpg) · [Phone search](images/redesign-search-phone.jpg) · [Phone details](images/redesign-stay-phone.jpg)
