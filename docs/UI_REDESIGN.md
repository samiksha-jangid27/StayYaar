# Spatial Studio: architecture and discovery

StayYaar is a JavaScript portfolio project. This iteration replaces the previous cream/cobalt editorial website with the chosen **cinematic graphite, ivory and warm amber** direction. The homepage, discovery and property-detail pages continue to use the existing Express API. The native Expo interface is unchanged.

## Art direction

The homepage stages a full-width architectural section against a dark, atmospheric background. Manrope handles the typography; DM Sans carries controls and body text. The brighter search/detail pages share the same restrained copper accent and neutral surfaces, with photos and practical facts leading navigation. A persistent header provides direct discovery, comparison, saved stays and account access. Mobile navigation has a labelled toggle and Escape dismissal.

The scene is an original furnished bedroom/living study, with parquet joints, walnut joinery, a timber divider, linen upholstery, floor-to-ceiling glazing, curtains, a work desk, lighting and planting. Surface grain uses deterministic local data textures. Geometry is authored in code; no model, texture service, image-generation subscription or remote scene embed is required.

This is a **stylised architectural concept**, not a scan or measured floor plan of a listing. Actual photos, household facts and costs come from listing records and are labelled separately. No independent property verification, real resident identities or business inventory is implied.

## Interaction and graceful degradation

- Drag or use accessible rotation buttons. Full-space, bedroom and living-area presets move the perspective camera. Day/evening controls change actual lights, including the floor lamp and headboard strip.
- Private/shared choices rebuild the appropriate bedroom configuration and link to the corresponding real search filter.
- A door-opening arrival runs once per browser session. It has Skip, Escape and replay controls, clears shortly after the scene becomes available, and has a 2.8-second deadline plus a CSS failsafe. It is absent from server-rendered/no-JavaScript content and suppressed for reduced motion.
- The arrival is portalled outside the hero stacking context. Closing it restores keyboard focus if focus was inside the overlay. Replay mounts an independent instance so another mounted scene cannot suppress it.
- Three.js loads near the scene viewport. Cold discovery does not mount a renderer. A matching architectural plan remains available before loading, with Save-Data, on failure or after choosing 2D mode.
- Rendering is capped at approximately 30fps and pixel ratio 1.5. Hidden/off-screen scenes stop scheduling work; paused scenes render on demand. Reduced motion skips camera interpolation and ambient drift.
- Teardown releases frames, observers, handlers, shadow targets, textures, geometries, materials and the GPU context. Context loss and setup failure clean up before falling back.

## Connected product flows

| Surface                    | Existing integration                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| Homepage search            | Location and monthly budget become `/explore` URL filters                                |
| Featured stays / discovery | Listing API supplies photos, totals, occupancy, sorting and pagination                   |
| Search controls            | Combined filters, debounced typing, removable chips and browser-history restoration      |
| Property page              | Listing-ID API lookup, photos, household details, availability, rules and itemised costs |
| Costs                      | Shared domain calculations; unknown utilities stay outside known totals                  |
| Saved / comparison         | Existing optimistic save persistence and comparison shortlist                            |
| Contact owner              | Authenticated enquiry creation and seeker/owner status workflow                          |

No backend endpoints, access rules or native-client contracts were changed for this design. Mobile form text stays at 16px to avoid focus zoom in iOS browsers. The measured sticky cost panel remains reachable when an enquiry form is taller than a desktop window. Icon-only detail actions retain explicit accessible names.

## Executed validation

- Production Next build, web lint and repository formatting checks passed locally.
- The local suite passed **64 tests**, with three PostgreSQL/Redis service-dependent skips (67 total). Four room tests exercise real Three.js geometry, materials and data textures with a stub renderer/browser scheduler. They cover disposal, visibility, context loss, setup failure and reduced-motion camera changes; they do not claim to render pixels.
- Production-preview browser checks covered arrival replay, Skip, Escape and automatic dismissal; camera presets, lighting, pause, 2D teardown/restoration; homepage search; combined mobile city/amenity filters; grid/list presentation; property navigation and cost switching; demo sign-in, saved-state persistence after reload and successful enquiry submission.
- Homepage, search and property details had document width equal to viewport width at **320px and 390px**. Expanded mobile filters also fit. These are browser viewport checks, not physical-device or native-app acceptance tests.
- The preview used an isolated in-memory database with the actual application routes and explicitly labelled sample inventory. No real enquiries or external emails were sent.

Hosted performance, physical-device GPU behaviour and large-user capacity are not inferred from this local walkthrough. CI validates the full PostgreSQL/Redis suite and deployment containers separately; see the repository Actions history.

## Read the implementation

[Homepage](../web/src/app/page.js) · [design system](../web/src/app/discovery.css) · [scene and resource lifecycle](../web/src/components/room/scene.mjs) · [scene controls](../web/src/components/room/room-viewer.js) · [arrival](../web/src/components/room/arrival.js) · [renderer tests](../web/test/room.test.mjs) · [search state](../web/src/app/explore/search.js) · [property interactions](../web/src/app/stays/%5Bid%5D/stay-detail.js)

## Actual browser captures

[Desktop homepage](images/spatial-home-desktop.jpg) · [arrival](images/spatial-arrival.jpg) · [search](images/spatial-search-desktop.jpg) · [property](images/spatial-stay-desktop.jpg) · [phone homepage](images/spatial-home-phone.jpg) · [phone search](images/spatial-search-phone.jpg) · [phone property](images/spatial-stay-phone.jpg)
